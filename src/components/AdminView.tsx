import { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Lock,
  Pencil,
  Plus,
  Star,
  Trash2,
  Unlock,
  User,
  Users,
} from 'lucide-react';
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
  JobApplication,
  JobPost,
  Review,
  TechnicianLevel,
  TechnicianProfile,
} from '../types';
import { formatThaiCurrency, formatThaiDate } from '../utils/storage';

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
}: AdminViewProps) {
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
          <p className="mt-1 text-xs text-gray-500">ทีมขนาด 2-10 คน</p>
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
                            <select
                              aria-label={`ระดับช่าง ${tech.name}`}
                              value={techLevel}
                              onChange={(e) =>
                                onUpdateTechLevel(
                                  tech.id,
                                  Number(e.target.value) as TechnicianLevel
                                )
                              }
                              className={`rounded-lg border px-2 py-1 text-xs font-semibold focus:border-sky-600 focus:outline-none ${levelMeta.badgeClass}`}
                            >
                              {TECHNICIAN_LEVELS.map((tier) => (
                                <option key={tier.level} value={tier.level}>
                                  {tier.shortLabel} (
                                  {tier.maxCategories === Infinity
                                    ? 'ไม่จำกัด'
                                    : `${tier.maxCategories} สาย`}
                                  )
                                </option>
                              ))}
                            </select>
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
