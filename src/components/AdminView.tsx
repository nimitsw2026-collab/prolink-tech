import { useMemo, useState } from 'react';
import {
  Ban,
  BarChart3,
  CheckCircle2,
  Clock,
  Crown,
  Eye,
  Lock,
  LocateFixed,
  MessageSquare,
  Monitor,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  Star,
  Trash2,
  Unlock,
  User,
  Users,
} from 'lucide-react';
import { REGION_ZONES } from '../data/filterData';
import { CATEGORY_MAP } from '../data/seed';
import {
  TECHNICIAN_LEVELS,
  computeRatingSummary,
  getSuggestedTechnicianLevel,
  getTechnicianLevelMeta,
  normalizeTechnicianLevel,
} from '../data/levels';
import {
  ApprovalStatus,
  ChatRoom,
  JobApplication,
  JobPost,
  KycSubmission,
  MembershipOrder,
  MilestoneRecord,
  PlatformPaymentSettings,
  Review,
  TechnicianLevel,
  TechnicianProfile,
} from '../types';
import { AdminAnalyticsSummary } from '../utils/analytics';
import { isMilestoneAwaitingAdmin } from '../utils/milestones';
import { formatThaiCurrency, formatThaiDate } from '../utils/storage';
import { AdminChatTab } from './AdminChatTab';
import { AdminKycPanel } from './AdminKycPanel';
import { AdminMembershipsTab } from './AdminMembershipsTab';
import { AdminMilestonesTab } from './AdminMilestonesTab';
import { CustomSelect } from './CustomSelect';

interface AdminViewProps {
  technicians: TechnicianProfile[];
  jobs: JobPost[];
  applications: JobApplication[];
  reviews?: Review[];
  onUpdateTechStatus: (id: string, status: ApprovalStatus) => void;
  onUpdateTechLevel?: (id: string, level: TechnicianLevel) => void;
  onToggleFeatured: (id: string) => void;
  onToggleJobStatus: (id: string) => void;
  onDeleteJob: (id: string) => void;
  onDeleteReview?: (id: string) => void;
  onViewJobApplicants: (job: JobPost) => void;
  onEditJob: (job: JobPost) => void;
  missingNewCategorySampleCount?: number;
  onAddSampleNewCategoryTechs?: () => Promise<void>;
  analyticsSummary?: AdminAnalyticsSummary | null;
  kycSubmissions?: KycSubmission[];
  onApproveKyc?: (submission: KycSubmission) => Promise<boolean>;
  onRejectKyc?: (submission: KycSubmission, reason: string) => Promise<boolean>;
  milestones?: MilestoneRecord[];
  onOpenMilestone?: (job: JobPost) => void;
  onAdminVerifyPlatformFee?: (
    milestone: MilestoneRecord,
    alsoVerifyStage1?: boolean,
    adminNote?: string
  ) => Promise<boolean>;
  membershipOrders?: MembershipOrder[];
  platformPayment?: PlatformPaymentSettings | null;
  onSavePlatformPayment?: (
    settings: Omit<PlatformPaymentSettings, 'updatedAt'>
  ) => Promise<boolean>;
  onApproveMembershipOrder?: (order: MembershipOrder) => Promise<boolean>;
  onRejectMembershipOrder?: (order: MembershipOrder, reason: string) => Promise<boolean>;
  chatRooms?: ChatRoom[];
  onOpenChatRoom?: (room: ChatRoom) => void;
  onNotify?: (text: string, tone?: 'success' | 'info' | 'warning') => void;
}

const TECH_STATUS_META: Record<
  ApprovalStatus,
  { label: string; colorClass: string; icon: typeof CheckCircle2 }
> = {
  approved: { label: 'อนุมัติแล้ว', colorClass: 'text-emerald-700', icon: CheckCircle2 },
  pending: { label: 'รออนุมัติ', colorClass: 'text-amber-700', icon: Clock },
  suspended: { label: 'ระงับการใช้งาน', colorClass: 'text-red-700', icon: Ban },
};

export function AdminView({
  technicians,
  jobs,
  applications,
  reviews = [],
  onUpdateTechStatus,
  onUpdateTechLevel,
  onToggleFeatured,
  onToggleJobStatus,
  onDeleteJob,
  onDeleteReview,
  onViewJobApplicants,
  onEditJob,
  missingNewCategorySampleCount = 0,
  onAddSampleNewCategoryTechs,
  analyticsSummary = null,
  kycSubmissions = [],
  onApproveKyc,
  onRejectKyc,
  milestones = [],
  onOpenMilestone,
  onAdminVerifyPlatformFee,
  membershipOrders = [],
  platformPayment = null,
  onSavePlatformPayment,
  onApproveMembershipOrder,
  onRejectMembershipOrder,
  chatRooms = [],
  onOpenChatRoom,
  onNotify,
}: AdminViewProps) {
  const [adminTab, setAdminTab] = useState<'overview' | 'milestones' | 'memberships' | 'chat'>(
    'overview'
  );
  const totalAdminUnreadChat = useMemo(
    () => chatRooms.reduce((sum, room) => sum + (room.unreadByAdmin || 0), 0),
    [chatRooms]
  );
  const [statusFilter, setStatusFilter] = useState<'all' | ApprovalStatus>('all');
  const [reviewDirectionFilter, setReviewDirectionFilter] = useState<
    'all' | 'customer_to_tech' | 'tech_to_customer'
  >('all');
  const [confirmDeleteJob, setConfirmDeleteJob] = useState<JobPost | null>(null);
  const [confirmDeleteReview, setConfirmDeleteReview] = useState<Review | null>(null);
  const [isAddingSamples, setIsAddingSamples] = useState(false);

  const techRatingById = useMemo(() => {
    const grouped: Record<string, Review[]> = {};
    reviews.forEach((r) => {
      if (r.direction === 'customer_to_tech' && r.targetTechnicianId) {
        if (!grouped[r.targetTechnicianId]) grouped[r.targetTechnicianId] = [];
        grouped[r.targetTechnicianId].push(r);
      }
    });
    const map: Record<string, { average: number; count: number; suggested: TechnicianLevel }> = {};
    Object.entries(grouped).forEach(([techId, list]) => {
      const summary = computeRatingSummary(list);
      map[techId] = {
        average: summary.average,
        count: summary.count,
        suggested: getSuggestedTechnicianLevel(summary.count, summary.average),
      };
    });
    return map;
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    if (reviewDirectionFilter === 'all') return reviews;
    return reviews.filter((r) => r.direction === reviewDirectionFilter);
  }, [reviews, reviewDirectionFilter]);

  const stats = useMemo(() => {
    const totalTechs = technicians.length;
    const totalTeams = technicians.filter((t) => t.type === 'team').length;
    const totalJobs = jobs.length;
    const pendingCount = technicians.filter((t) => t.status === 'pending').length;
    return { totalTechs, totalTeams, totalJobs, pendingCount };
  }, [technicians, jobs]);

  const filteredTechnicians = useMemo(() => {
    if (statusFilter === 'all') return technicians;
    return technicians.filter((t) => t.status === statusFilter);
  }, [technicians, statusFilter]);

  const applicantCountByJob = useMemo(() => {
    const map: Record<string, number> = {};
    applications.forEach((app) => {
      map[app.jobId] = (map[app.jobId] || 0) + 1;
    });
    return map;
  }, [applications]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-gray-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            แดชบอร์ดบริหารจัดการระบบ
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            ตรวจสอบอนุมัติโปรไฟล์ช่าง ดันโปรไฟล์แนะนำขึ้นหน้าแรก และดูแลรายการประกาศงานของลูกค้า
          </p>
        </div>
        {missingNewCategorySampleCount > 0 && onAddSampleNewCategoryTechs && (
          <button
            type="button"
            disabled={isAddingSamples}
            onClick={async () => {
              setIsAddingSamples(true);
              try {
                await onAddSampleNewCategoryTechs();
              } finally {
                setIsAddingSamples(false);
              }
            }}
            className="inline-flex shrink-0 items-center gap-2 self-start whitespace-nowrap rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
          >
            <Plus className="h-4 w-4 shrink-0" />
            {isAddingSamples
              ? 'กำลังเพิ่มทีมช่างตัวอย่าง...'
              : `เพิ่มทีมช่างตัวอย่าง 4 สายงานใหม่ (${missingNewCategorySampleCount})`}
          </button>
        )}
      </div>

      {/* Admin Dashboard Tabs */}
      <div className="mt-5 flex items-center gap-2 overflow-x-auto border-b border-gray-200 scrollbar-none">
        <button
          type="button"
          onClick={() => setAdminTab('overview')}
          className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
            adminTab === 'overview'
              ? 'border-blue-900 text-blue-900'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <Users className="h-4 w-4 shrink-0" />
          ภาพรวม &amp; ช่าง / KYC
        </button>
        <button
          type="button"
          onClick={() => setAdminTab('milestones')}
          className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
            adminTab === 'milestones'
              ? 'border-blue-900 text-blue-900'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <ShieldCheck className="h-4 w-4 shrink-0" />
          ตรวจงวดงาน 30/40/30
          {milestones.filter(isMilestoneAwaitingAdmin).length > 0 && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 tabular-nums">
              {milestones.filter(isMilestoneAwaitingAdmin).length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setAdminTab('memberships')}
          className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
            adminTab === 'memberships'
              ? 'border-blue-900 text-blue-900'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <Crown className="h-4 w-4 shrink-0 text-amber-500" />
          ตรวจสลิปอัปเกรด Level
          {membershipOrders.filter((o) => o.status === 'pending').length > 0 && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 tabular-nums">
              {membershipOrders.filter((o) => o.status === 'pending').length}
            </span>
          )}
        </button>
        {onOpenChatRoom && (
          <button
            type="button"
            onClick={() => setAdminTab('chat')}
            className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
              adminTab === 'chat'
                ? 'border-blue-900 text-blue-900'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <MessageSquare className="h-4 w-4 shrink-0" />
            กล่องข้อความ
            {totalAdminUnreadChat > 0 && (
              <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                {totalAdminUnreadChat > 99 ? '99+' : totalAdminUnreadChat}
              </span>
            )}
          </button>
        )}
      </div>

      {adminTab === 'chat' && onOpenChatRoom && (
        <AdminChatTab rooms={chatRooms} onOpenRoom={onOpenChatRoom} onNotify={onNotify} />
      )}

      {adminTab === 'milestones' && onOpenMilestone && (
        <AdminMilestonesTab
          milestones={milestones}
          jobs={jobs}
          onOpenMilestone={onOpenMilestone}
          onAdminVerifyPlatformFee={onAdminVerifyPlatformFee}
        />
      )}

      {adminTab === 'memberships' &&
        onSavePlatformPayment &&
        onApproveMembershipOrder &&
        onRejectMembershipOrder && (
          <AdminMembershipsTab
            orders={membershipOrders}
            platformPayment={platformPayment}
            onSavePlatformPayment={onSavePlatformPayment}
            onApproveOrder={onApproveMembershipOrder}
            onRejectOrder={onRejectMembershipOrder}
          />
        )}

      {adminTab === 'overview' && (
        <>
      {/* KPI Overview Strip */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-xs font-medium text-gray-500">จำนวนช่างทั้งหมด</p>
          <p className="mt-2 text-3xl font-bold text-blue-900 tabular-nums">{stats.totalTechs}</p>
          <p className="mt-1 text-xs text-gray-500">รวมรายบุคคลและทีมช่าง</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-xs font-medium text-gray-500">จำนวนทีมช่าง</p>
          <p className="mt-2 text-3xl font-bold text-sky-700 tabular-nums">{stats.totalTeams}</p>
          <p className="mt-1 text-xs text-gray-500">สำหรับงานทีมช่าง</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-xs font-medium text-gray-500">โพสต์งานของลูกค้า</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">{stats.totalJobs}</p>
          <p className="mt-1 text-xs text-gray-500 tabular-nums">
            เปิดรับสมัคร {jobs.filter((j) => j.status === 'open').length} งาน
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-xs font-medium text-gray-500">รายการรออนุมัติ</p>
          <p
            className={`mt-2 text-3xl font-bold tabular-nums ${
              stats.pendingCount > 0 ? 'text-amber-600' : 'text-emerald-700'
            }`}
          >
            {stats.pendingCount}
          </p>
          <p className="mt-1 text-xs text-gray-500">โปรไฟล์ที่รอการตรวจสอบ</p>
        </div>
      </div>

      {/* Visitor & Behavior Analytics Summary */}
      <section className="mt-8 overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex flex-col gap-2 border-b border-gray-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-[#1E3A8A]">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                สรุปสถิติการเข้าชมและพฤติกรรมผู้ใช้
              </h2>
              <p className="text-xs text-gray-500">
                นับยอดรวมแบบไม่ระบุตัวตน (PDPA-safe) ทำงานร่วมกับ Firebase Analytics / GA4 (G-MLH44ER9KJ)
              </p>
            </div>
          </div>
          {analyticsSummary?.global.updatedAt && (
            <span className="text-[11px] text-gray-500">
              อัปเดตล่าสุด {formatThaiDate(analyticsSummary.global.updatedAt)}
            </span>
          )}
        </div>

        {!analyticsSummary ? (
          <div className="px-5 py-8 text-center text-sm text-gray-500">
            กำลังโหลดข้อมูลสถิติ... (หากยังไม่ขึ้นตัวเลข กรุณา Publish Firestore Rules สำหรับ collection{' '}
            <code className="rounded bg-gray-100 px-1.5 py-0.5 text-xs">site_stats</code>)
          </div>
        ) : (
          <div className="space-y-6 p-5">
            {(() => {
              const g = analyticsSummary.global;
              const totalContacts = g.totalPhoneClicks + g.totalPhoneCopies;
              const contactRate =
                g.totalTechViews > 0
                  ? Math.round((totalContacts / g.totalTechViews) * 1000) / 10
                  : 0;
              const deviceTotal = g.mobileViews + g.desktopViews;
              const mobilePct =
                deviceTotal > 0 ? Math.round((g.mobileViews / deviceTotal) * 100) : 0;
              const userTotal = g.guestViews + g.memberViews;
              const guestPct = userTotal > 0 ? Math.round((g.guestViews / userTotal) * 100) : 0;
              const maxDailyViews = Math.max(
                1,
                ...analyticsSummary.daily.map((d) => d.views)
              );
              const maxCatCount = Math.max(
                1,
                ...analyticsSummary.topCategories.map((c) => c.count)
              );
              const maxZoneCount = Math.max(
                1,
                ...analyticsSummary.topZones.map((z) => z.count)
              );
              const zoneLabelMap = Object.fromEntries(
                REGION_ZONES.map((z) => [z.id, z.label])
              );

              return (
                <>
                  {/* Traffic KPI Row */}
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-4">
                      <p className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600">
                        <Eye className="h-3.5 w-3.5 text-[#1E3A8A]" />
                        การเข้าชมทั้งหมด
                      </p>
                      <p className="mt-1.5 text-2xl font-bold text-[#1E3A8A] tabular-nums">
                        {g.totalViews.toLocaleString('th-TH')}
                      </p>
                      <p className="mt-0.5 text-[11px] text-gray-500 tabular-nums">
                        ติดตั้งแอป PWA: {g.pwaViews.toLocaleString('th-TH')} ครั้ง
                      </p>
                    </div>

                    <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-4">
                      <p className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600">
                        <Users className="h-3.5 w-3.5 text-sky-700" />
                        เปิดดูโปรไฟล์ช่าง
                      </p>
                      <p className="mt-1.5 text-2xl font-bold text-sky-700 tabular-nums">
                        {g.totalTechViews.toLocaleString('th-TH')}
                      </p>
                      <p className="mt-0.5 text-[11px] text-gray-500 tabular-nums">
                        กดเปิดฟอร์มโพสต์งาน: {g.totalPostJobOpens.toLocaleString('th-TH')} ครั้ง
                      </p>
                    </div>

                    <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-4">
                      <p className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600">
                        <Phone className="h-3.5 w-3.5 text-emerald-700" />
                        กดโทร / คัดลอกเบอร์
                      </p>
                      <p className="mt-1.5 text-2xl font-bold text-emerald-700 tabular-nums">
                        {totalContacts.toLocaleString('th-TH')}
                      </p>
                      <p className="mt-0.5 text-[11px] text-gray-500 tabular-nums">
                        โทร {g.totalPhoneClicks} · คัดลอก {g.totalPhoneCopies} (อัตรา {contactRate}%)
                      </p>
                    </div>

                    <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-4">
                      <p className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600">
                        <Search className="h-3.5 w-3.5 text-amber-700" />
                        ค้นหา & GPS ใกล้ฉัน
                      </p>
                      <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
                        {g.totalSearches.toLocaleString('th-TH')}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-gray-500 tabular-nums">
                        <LocateFixed className="h-3 w-3 text-emerald-600" />
                        กด GPS ใกล้ฉัน: {g.totalNearbyClicks.toLocaleString('th-TH')} ครั้ง
                      </p>
                    </div>
                  </div>

                  {/* Device & User Type Split */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-gray-200 p-4">
                      <div className="flex items-center justify-between text-xs font-semibold text-gray-700">
                        <span className="inline-flex items-center gap-1.5">
                          <Smartphone className="h-3.5 w-3.5 text-sky-700" />
                          มือถือ {g.mobileViews.toLocaleString('th-TH')} ({mobilePct}%)
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Monitor className="h-3.5 w-3.5 text-slate-600" />
                          คอมพิวเตอร์ {g.desktopViews.toLocaleString('th-TH')} (
                          {deviceTotal > 0 ? 100 - mobilePct : 0}%)
                        </span>
                      </div>
                      <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
                        <div
                          className="h-full bg-sky-600 transition-all"
                          style={{ width: `${deviceTotal > 0 ? mobilePct : 0}%` }}
                        />
                        <div
                          className="h-full bg-slate-400 transition-all"
                          style={{ width: `${deviceTotal > 0 ? 100 - mobilePct : 0}%` }}
                        />
                      </div>
                    </div>

                    <div className="rounded-xl border border-gray-200 p-4">
                      <div className="flex items-center justify-between text-xs font-semibold text-gray-700">
                        <span>
                          ผู้เยี่ยมชมทั่วไป {g.guestViews.toLocaleString('th-TH')} ({guestPct}%)
                        </span>
                        <span>
                          สมาชิกที่ล็อกอิน {g.memberViews.toLocaleString('th-TH')} (
                          {userTotal > 0 ? 100 - guestPct : 0}%)
                        </span>
                      </div>
                      <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
                        <div
                          className="h-full bg-amber-500 transition-all"
                          style={{ width: `${userTotal > 0 ? guestPct : 0}%` }}
                        />
                        <div
                          className="h-full bg-[#1E3A8A] transition-all"
                          style={{ width: `${userTotal > 0 ? 100 - guestPct : 0}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 14-day Daily Pageviews Chart */}
                  <div className="rounded-xl border border-gray-200 p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900">
                        สถิติการเข้าชมรายวัน (ย้อนหลังสูงสุด 14 วัน)
                      </h3>
                      <span className="text-[11px] text-gray-500">หน่วย: ครั้ง/วัน</span>
                    </div>
                    {analyticsSummary.daily.length === 0 ? (
                      <p className="py-6 text-center text-xs text-gray-500">
                        ยังไม่มีข้อมูลสถิติรายวัน
                      </p>
                    ) : (
                      <div className="mt-4 flex h-36 items-end gap-2 overflow-x-auto pb-1">
                        {analyticsSummary.daily.map((day) => {
                          const heightPct = Math.max(
                            6,
                            Math.round((day.views / maxDailyViews) * 100)
                          );
                          const shortDate = day.date.slice(5); // MM-DD
                          return (
                            <div
                              key={day.date}
                              className="flex min-w-[34px] flex-1 flex-col items-center justify-end gap-1"
                              title={`${day.date}: เข้าชม ${day.views} · ดูช่าง ${day.techViews} · โทร/คัดลอก ${day.phoneClicks + day.phoneCopies}`}
                            >
                              <span className="text-[10px] font-semibold text-slate-700 tabular-nums">
                                {day.views}
                              </span>
                              <div className="flex h-24 w-full max-w-[32px] items-end rounded-t-md bg-gray-100">
                                <div
                                  className="w-full rounded-t-md bg-[#1E3A8A] transition-all"
                                  style={{ height: `${heightPct}%` }}
                                />
                              </div>
                              <span className="text-[10px] text-gray-500 tabular-nums">
                                {shortDate}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Top Categories & Top Zones */}
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="rounded-xl border border-gray-200 p-4">
                      <h3 className="text-sm font-bold text-slate-900">สายงานที่ถูกค้นหามากที่สุด</h3>
                      {analyticsSummary.topCategories.length === 0 ? (
                        <p className="py-4 text-center text-xs text-gray-500">ยังไม่มีสถิติการค้นหา</p>
                      ) : (
                        <div className="mt-3 space-y-2.5">
                          {analyticsSummary.topCategories.map((item) => {
                            const label =
                              CATEGORY_MAP[item.id as keyof typeof CATEGORY_MAP]?.shortLabel ||
                              item.id;
                            const pct = Math.max(8, Math.round((item.count / maxCatCount) * 100));
                            return (
                              <div key={item.id} className="space-y-1">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-medium text-gray-800">{label}</span>
                                  <span className="font-semibold text-slate-900 tabular-nums">
                                    {item.count.toLocaleString('th-TH')} ครั้ง
                                  </span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
                                  <div
                                    className="h-full rounded-full bg-sky-600"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-gray-200 p-4">
                      <h3 className="text-sm font-bold text-slate-900">โซนพื้นที่ที่ถูกค้นหามากที่สุด</h3>
                      {analyticsSummary.topZones.length === 0 ? (
                        <p className="py-4 text-center text-xs text-gray-500">ยังไม่มีสถิติการค้นหาโซน</p>
                      ) : (
                        <div className="mt-3 space-y-2.5">
                          {analyticsSummary.topZones.map((item) => {
                            const label = zoneLabelMap[item.id] || item.id;
                            const pct = Math.max(8, Math.round((item.count / maxZoneCount) * 100));
                            return (
                              <div key={item.id} className="space-y-1">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-medium text-gray-800">{label}</span>
                                  <span className="font-semibold text-slate-900 tabular-nums">
                                    {item.count.toLocaleString('th-TH')} ครั้ง
                                  </span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
                                  <div
                                    className="h-full rounded-full bg-emerald-600"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Top 10 Technicians */}
                  <div className="overflow-hidden rounded-xl border border-gray-200">
                    <div className="border-b border-gray-100 bg-gray-50 px-4 py-3">
                      <h3 className="text-sm font-bold text-slate-900">
                        ช่าง / ทีมช่างที่มีผู้สนใจมากที่สุด (Top 10)
                      </h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[520px] divide-y divide-gray-200 text-left text-xs">
                        <thead className="bg-white font-semibold text-gray-600">
                          <tr>
                            <th className="px-4 py-2.5">ชื่อช่าง / ทีมช่าง</th>
                            <th className="px-4 py-2.5 text-right">ดูโปรไฟล์</th>
                            <th className="px-4 py-2.5 text-right">กดโทร</th>
                            <th className="px-4 py-2.5 text-right">คัดลอกเบอร์</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {analyticsSummary.topTechs.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="px-4 py-6 text-center text-gray-500">
                                ยังไม่มีสถิติการเข้าดูโปรไฟล์ช่าง
                              </td>
                            </tr>
                          ) : (
                            analyticsSummary.topTechs.map((item) => (
                              <tr key={item.techId} className="hover:bg-gray-50/70">
                                <td className="px-4 py-2.5 font-semibold text-slate-900">
                                  {item.techName}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums text-sky-800">
                                  {item.views.toLocaleString('th-TH')}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums text-emerald-700 font-semibold">
                                  {item.phoneClicks.toLocaleString('th-TH')}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums text-gray-700">
                                  {item.phoneCopies.toLocaleString('th-TH')}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        )}
      </section>

      {onApproveKyc && onRejectKyc && (
        <AdminKycPanel
          submissions={kycSubmissions}
          onApprove={onApproveKyc}
          onReject={onRejectKyc}
        />
      )}

      {/* Technician Management Table */}
      <section className="mt-8 overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-gray-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">ตารางจัดการรายชื่อช่างและทีมช่าง</h2>
            <p className="text-xs text-gray-500">
              การอนุมัติ ระงับ หรือปักหมุดแนะนำจะอัปเดตผลในหน้าลูกค้าทันที
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-gray-100 p-1">
            {(
              [
                { id: 'all', label: 'ทั้งหมด' },
                { id: 'approved', label: 'อนุมัติแล้ว' },
                { id: 'pending', label: 'รออนุมัติ' },
                { id: 'suspended', label: 'ระงับ' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === opt.id
                    ? 'bg-white text-blue-900 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] divide-y divide-gray-200 text-left text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-600">
              <tr>
                <th className="px-5 py-3">ชื่อช่าง / ทีมช่าง</th>
                <th className="px-4 py-3">รูปแบบ</th>
                <th className="px-4 py-3">ระดับช่าง</th>
                <th className="px-4 py-3">สายงานที่รับ</th>
                <th className="px-4 py-3">สถานะ</th>
                <th className="px-4 py-3 text-center">แนะนำหน้าแรก</th>
                <th className="px-5 py-3 text-right">การจัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredTechnicians.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-gray-500">
                    ไม่มีรายชื่อช่างในสถานะนี้
                  </td>
                </tr>
              ) : (
                filteredTechnicians.map((tech) => {
                  const statusMeta = TECH_STATUS_META[tech.status];
                  const StatusIcon = statusMeta.icon;
                  const techLevel = normalizeTechnicianLevel(tech.level);
                  const levelMeta = getTechnicianLevelMeta(techLevel);

                  return (
                    <tr key={tech.id} className="transition-colors hover:bg-gray-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{tech.name}</p>
                        <p className="mt-0.5 text-xs text-gray-500 tabular-nums">
                          {tech.phone} · {tech.serviceArea}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            tech.type === 'team' ? 'text-blue-900' : 'text-sky-700'
                          }`}
                        >
                          {tech.type === 'team' ? (
                            <Users className="h-3.5 w-3.5" />
                          ) : (
                            <User className="h-3.5 w-3.5" />
                          )}
                          {tech.type === 'team' ? `ทีม ${tech.teamSize} คน` : 'คนเดียว'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {onUpdateTechLevel ? (
                          <div className="flex flex-col items-start gap-1">
                            <CustomSelect
                              ariaLabel={`ระดับช่าง ${tech.name}`}
                              sheetTitle={`ปรับระดับช่าง: ${tech.name}`}
                              value={String(techLevel)}
                              onChange={(val) =>
                                onUpdateTechLevel(tech.id, Number(val) as TechnicianLevel)
                              }
                              options={TECHNICIAN_LEVELS.map((tier) => ({
                                value: String(tier.level),
                                label: tier.shortLabel,
                                sublabel:
                                  tier.maxCategories === Infinity
                                    ? 'ไม่จำกัด'
                                    : `${tier.maxCategories} สาย`,
                              }))}
                              className={`min-w-[116px] rounded-lg border px-2 py-1 text-xs font-semibold focus:border-sky-600 focus:outline-none ${levelMeta.badgeClass}`}
                            />
                            {techRatingById[tech.id] ? (
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700 tabular-nums">
                                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                  {techRatingById[tech.id].average.toFixed(1)} (
                                  {techRatingById[tech.id].count})
                                </span>
                                {techRatingById[tech.id].suggested > techLevel && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateTechLevel(
                                        tech.id,
                                        techRatingById[tech.id].suggested
                                      )
                                    }
                                    className="rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 transition-colors hover:bg-emerald-100"
                                  >
                                    แนะนำ Lv.{techRatingById[tech.id].suggested}
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-[11px] text-gray-400">ยังไม่มีรีวิว</span>
                            )}
                          </div>
                        ) : (
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${levelMeta.badgeClass}`}
                          >
                            {levelMeta.shortLabel}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-gray-600">
                        {tech.categories.map((cat) => CATEGORY_MAP[cat].shortLabel).join(' · ')}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusMeta.colorClass}`}
                        >
                          <StatusIcon className="h-3.5 w-3.5" />
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onToggleFeatured(tech.id)}
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                            tech.featured
                              ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                              : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              tech.featured ? 'fill-amber-500 text-amber-500' : 'text-gray-400'
                            }`}
                          />
                          {tech.featured ? 'แนะนำอยู่' : 'ตั้งแนะนำ'}
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {tech.status !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => onUpdateTechStatus(tech.id, 'approved')}
                              className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                            >
                              อนุมัติ
                            </button>
                          )}
                          {tech.status !== 'suspended' && (
                            <button
                              type="button"
                              onClick={() => onUpdateTechStatus(tech.id, 'suspended')}
                              className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50"
                            >
                              ระงับการใช้งาน
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Job Posts Management Table */}
      <section className="mt-8 overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900">ตารางจัดการโพสต์งานของลูกค้า</h2>
          <p className="text-xs text-gray-500">
            ตรวจสอบประกาศทั้งหมด ปิดรับสมัครชั่วคราว หรือลบโพสต์ที่ไม่เหมาะสม
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] divide-y divide-gray-200 text-left text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-600">
              <tr>
                <th className="px-5 py-3">หัวข้องาน / ผู้ประกาศ</th>
                <th className="px-4 py-3">หมวดหมู่</th>
                <th className="px-4 py-3 text-right">งบประมาณ</th>
                <th className="px-4 py-3 text-center">ผู้สมัคร</th>
                <th className="px-4 py-3">สถานะ</th>
                <th className="px-5 py-3 text-right">การจัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-gray-500">
                    ยังไม่มีรายการโพสต์งานในระบบ
                  </td>
                </tr>
              ) : (
                jobs.map((job) => {
                  const appCount = applicantCountByJob[job.id] || 0;
                  const isOpen = job.status === 'open';

                  return (
                    <tr key={job.id} className="transition-colors hover:bg-gray-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{job.title}</p>
                        <p className="mt-0.5 text-xs text-gray-500">
                          {job.customerName} · {job.province} · {formatThaiDate(job.createdAt)}
                        </p>
                        {job.selectedTechnicianName && (
                          <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            เลือกช่างแล้ว: {job.selectedTechnicianName}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-gray-700 whitespace-nowrap">
                        {CATEGORY_MAP[job.category].shortLabel}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-blue-900 tabular-nums whitespace-nowrap">
                        {formatThaiCurrency(job.budget)}
                      </td>
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewJobApplicants(job)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors ${
                            appCount > 0
                              ? 'bg-sky-50 text-sky-800 hover:bg-sky-100'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                        >
                          <Users className="h-3.5 w-3.5" />
                          {appCount} ราย
                        </button>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            isOpen ? 'text-emerald-700' : 'text-gray-500'
                          }`}
                        >
                          {isOpen ? (
                            <Unlock className="h-3.5 w-3.5" />
                          ) : (
                            <Lock className="h-3.5 w-3.5" />
                          )}
                          {isOpen ? 'เปิดรับสมัคร' : 'ปิดรับสมัคร'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onEditJob(job)}
                            className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            แก้ไข
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleJobStatus(job.id)}
                            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                          >
                            {isOpen ? 'ปิดรับสมัคร' : 'เปิดรับอีกครั้ง'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteJob(job)}
                            className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            ลบโพสต์
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Reviews Moderation Table */}
      <section className="mt-8 overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-gray-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              ตารางจัดการรีวิวและความคิดเห็น ({reviews.length})
            </h2>
            <p className="text-xs text-gray-500">
              ตรวจสอบคะแนนและความคิดเห็นทั้งจากลูกค้าและช่าง เพื่อพิจารณาเลื่อนระดับหรือลบข้อความที่ไม่เหมาะสม
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-gray-100 p-1">
            {(
              [
                { id: 'all', label: 'ทั้งหมด' },
                { id: 'customer_to_tech', label: 'ลูกค้า → ช่าง' },
                { id: 'tech_to_customer', label: 'ช่าง → ลูกค้า' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setReviewDirectionFilter(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  reviewDirectionFilter === opt.id
                    ? 'bg-white text-blue-900 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] divide-y divide-gray-200 text-left text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-600">
              <tr>
                <th className="px-5 py-3">ทิศทาง</th>
                <th className="px-4 py-3">ผู้รีวิว → ผู้รับรีวิว</th>
                <th className="px-4 py-3">คะแนน</th>
                <th className="px-4 py-3">จุดเด่น / ความคิดเห็น</th>
                <th className="px-4 py-3">วันที่</th>
                {onDeleteReview && <th className="px-5 py-3 text-right">การจัดการ</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredReviews.length === 0 ? (
                <tr>
                  <td
                    colSpan={onDeleteReview ? 6 : 5}
                    className="px-5 py-10 text-center text-sm text-gray-500"
                  >
                    ยังไม่มีรายการรีวิวในหมวดนี้
                  </td>
                </tr>
              ) : (
                filteredReviews.map((review) => {
                  const isCustomerToTech = review.direction === 'customer_to_tech';
                  return (
                    <tr key={review.id} className="transition-colors hover:bg-gray-50/70">
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${
                            isCustomerToTech
                              ? 'border-sky-200 bg-sky-50 text-sky-800'
                              : 'border-indigo-200 bg-indigo-50 text-indigo-800'
                          }`}
                        >
                          {isCustomerToTech ? 'ลูกค้า → ช่าง' : 'ช่าง → ลูกค้า'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-semibold text-slate-900">
                          {review.reviewerName} →{' '}
                          <span className="text-blue-900">{review.targetName}</span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-gray-500">
                          งาน: {review.jobTitle}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 tabular-nums">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {review.rating}/5
                        </span>
                      </td>
                      <td className="px-4 py-3.5 max-w-xs">
                        {review.tags && review.tags.length > 0 && (
                          <div className="mb-1 flex flex-wrap gap-1">
                            {review.tags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-700"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                        {review.comment && (
                          <p className="text-xs leading-relaxed text-gray-700">{review.comment}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-gray-500 whitespace-nowrap">
                        {formatThaiDate(review.createdAt)}
                      </td>
                      {onDeleteReview && (
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteReview(review)}
                            className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            ลบ
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
        </>
      )}

      {/* Confirm Delete Job Modal */}
      {confirmDeleteJob && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmDeleteJob(null);
          }}
        >
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">ยืนยันการลบโพสต์งาน</h3>
            <p className="mt-2 text-sm text-gray-600">
              คุณต้องการลบประกาศ &ldquo;{confirmDeleteJob.title}&rdquo; ออกจากระบบหรือไม่? การลบนี้ไม่สามารถย้อนกลับได้
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteJob(null)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteJob(confirmDeleteJob.id);
                  setConfirmDeleteJob(null);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                ยืนยันลบโพสต์
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Review Modal */}
      {confirmDeleteReview && onDeleteReview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmDeleteReview(null);
          }}
        >
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">ยืนยันการลบรีวิว</h3>
            <p className="mt-2 text-sm text-gray-600">
              คุณต้องการลบรีวิวจาก &ldquo;{confirmDeleteReview.reviewerName}&rdquo; ถึง &ldquo;
              {confirmDeleteReview.targetName}&rdquo; ({confirmDeleteReview.rating} ดาว) ออกจากระบบหรือไม่?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteReview(null)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteReview(confirmDeleteReview.id);
                  setConfirmDeleteReview(null);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                ยืนยันลบรีวิว
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
