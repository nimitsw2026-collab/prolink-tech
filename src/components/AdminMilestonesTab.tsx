import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { JobPost, MilestoneRecord } from '../types';
import {
  PLATFORM_FEE_STATUS_META,
  getMilestoneSummaryLabel,
  isMilestoneAwaitingAdmin,
  isSafeStorageUrl,
  resolveMilestonePlatformFee,
} from '../utils/milestones';
import { formatThaiCurrency, formatThaiDate } from '../utils/storage';

type MilestoneFilter = 'awaiting_admin' | 'disputed' | 'in_progress' | 'completed' | 'all';

interface AdminMilestonesTabProps {
  milestones: MilestoneRecord[];
  jobs: JobPost[];
  onOpenMilestone: (job: JobPost) => void;
  onAdminVerifyPlatformFee?: (
    milestone: MilestoneRecord,
    alsoVerifyStage1?: boolean,
    adminNote?: string
  ) => Promise<boolean>;
}

export function AdminMilestonesTab({
  milestones,
  jobs,
  onOpenMilestone,
  onAdminVerifyPlatformFee,
}: AdminMilestonesTabProps) {
  const [filter, setFilter] = useState<MilestoneFilter>('awaiting_admin');
  const [busyFeeId, setBusyFeeId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const stats = useMemo(() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();

    let awaiting = 0;
    let disputed = 0;
    let inProgress = 0;
    let completed = 0;
    let feeThisMonth = 0;
    let feeAllTime = 0;

    milestones.forEach((m) => {
      if (m.overallStatus === 'disputed') disputed += 1;
      if (isMilestoneAwaitingAdmin(m)) awaiting += 1;
      if (m.overallStatus === 'completed' || m.stage3.status === 'closed') {
        completed += 1;
      } else {
        inProgress += 1;
      }
      const fee = resolveMilestonePlatformFee(m);
      if (fee.status === 'paid' && fee.amount > 0) {
        feeAllTime += fee.amount;
        const paidDateStr = m.platformFeeVerifiedAt || m.updatedAt;
        const d = paidDateStr ? new Date(paidDateStr) : null;
        if (d && d.getFullYear() === curYear && d.getMonth() === curMonth) {
          feeThisMonth += fee.amount;
        }
      }
    });
    return {
      awaiting,
      disputed,
      inProgress,
      completed,
      all: milestones.length,
      feeThisMonth,
      feeAllTime,
    };
  }, [milestones]);

  const filtered = useMemo(() => {
    return milestones.filter((m) => {
      if (filter === 'all') return true;
      if (filter === 'disputed') return m.overallStatus === 'disputed';
      if (filter === 'completed') {
        return m.overallStatus === 'completed' || m.stage3.status === 'closed';
      }
      if (filter === 'in_progress') {
        return m.overallStatus !== 'completed' && m.stage3.status !== 'closed';
      }
      return isMilestoneAwaitingAdmin(m);
    });
  }, [milestones, filter]);

  return (
    <div className="mt-6 space-y-5 pb-24 md:pb-0">
      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="text-xs font-medium text-amber-800">รอแอดมินตรวจสอบ</p>
          <p className="mt-1 text-2xl font-bold text-amber-900 tabular-nums">{stats.awaiting}</p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/70 p-4">
          <p className="text-xs font-medium text-red-800">มีข้อพิพาท</p>
          <p className="mt-1 text-2xl font-bold text-red-900 tabular-nums">{stats.disputed}</p>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4">
          <p className="text-xs font-medium text-sky-800">กำลังดำเนินงาน</p>
          <p className="mt-1 text-2xl font-bold text-blue-900 tabular-nums">{stats.inProgress}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <p className="text-xs font-medium text-emerald-800">ปิดงานสมบูรณ์</p>
          <p className="mt-1 text-2xl font-bold text-emerald-900 tabular-nums">{stats.completed}</p>
        </div>
        <div className="col-span-2 rounded-xl border border-blue-200 bg-blue-50/70 p-4 lg:col-span-1">
          <p className="flex items-center gap-1 text-xs font-medium text-blue-900">
            <Banknote className="h-3.5 w-3.5 shrink-0" />
            ยอดค่าธรรมเนียมเดือนนี้
          </p>
          <p className="mt-1 text-2xl font-bold text-blue-900 tabular-nums">
            {formatThaiCurrency(stats.feeThisMonth)}
          </p>
          <p className="mt-0.5 text-[11px] text-blue-800/80 tabular-nums">
            สะสมทั้งหมด {formatThaiCurrency(stats.feeAllTime)}
          </p>
        </div>
      </div>

      {/* Table card */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-gray-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <ShieldCheck className="h-5 w-5 text-blue-900" />
              ตรวจงวดงาน 30/40/30 (Admin-Assisted)
            </h2>
            <p className="text-xs text-gray-500">
              ตรวจสอบสลิปโอนตรงเข้าบัญชีช่าง รูปหน้างาน สลิปค่าธรรมเนียมแพลตฟอร์ม และกดรับทราบ/ปิดงาน
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-gray-100 p-1">
            {(
              [
                { id: 'awaiting_admin', label: `รอตรวจ (${stats.awaiting})` },
                { id: 'disputed', label: `ข้อพิพาท (${stats.disputed})` },
                { id: 'in_progress', label: `กำลังทำ (${stats.inProgress})` },
                { id: 'completed', label: `ปิดแล้ว (${stats.completed})` },
                { id: 'all', label: `ทั้งหมด (${stats.all})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  filter === tab.id
                    ? 'bg-white text-blue-900 shadow-xs'
                    : 'text-gray-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-5 py-3">งาน / คู่สัญญา</th>
                <th className="px-4 py-3">ยอดแบ่งงวด 30/40/30</th>
                <th className="px-4 py-3">ค่าธรรมเนียมแพลตฟอร์ม</th>
                <th className="px-4 py-3">ความคืบหน้าหลักฐาน</th>
                <th className="px-4 py-3">สถานะ</th>
                <th className="px-5 py-3 text-right">ตรวจสอบ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-gray-500">
                    ไม่มีรายการงวดงานในหมวดที่เลือก
                  </td>
                </tr>
              ) : (
                filtered.map((m) => {
                  const job = jobs.find((j) => j.id === m.jobId);
                  const summary = getMilestoneSummaryLabel(m);
                  const fee = resolveMilestonePlatformFee(m);
                  const feeMeta = PLATFORM_FEE_STATUS_META[fee.status];
                  const slip = m.platformFeeSlip;
                  const slipSafe = isSafeStorageUrl(slip?.url);

                  return (
                    <tr key={m.id} className="hover:bg-gray-50/60">
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-slate-900">{m.jobTitle}</p>
                        <p className="mt-0.5 text-xs text-gray-600">
                          ลูกค้า: {m.customerName} · ช่าง: {m.technicianName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-gray-400">
                          อัปเดตล่าสุด {formatThaiDate(m.updatedAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs tabular-nums">
                        <p className="font-bold text-slate-900">
                          รวม {formatThaiCurrency(m.totalAmount)}
                        </p>
                        <p className="mt-0.5 text-gray-600">
                          {formatThaiCurrency(m.stage1Amount)} / {formatThaiCurrency(m.stage2Amount)}{' '}
                          / {formatThaiCurrency(m.stage3Amount)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-slate-900 tabular-nums">
                            {fee.amount === 0 ? '0 บ.' : formatThaiCurrency(fee.amount)}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-bold leading-none ${feeMeta.badgeClass}`}
                          >
                            {feeMeta.label}
                          </span>
                        </div>
                        {slip && slipSafe && (
                          <div className="mt-1.5 flex items-center gap-2">
                            {slip.contentType === 'application/pdf' ? (
                              <a
                                href={slip.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-900 hover:underline"
                              >
                                <FileText className="h-3.5 w-3.5 text-red-600" />
                                สลิป PDF
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setLightboxUrl(slip.url)}
                                className="overflow-hidden rounded border border-gray-200 hover:border-sky-500"
                                title="คลิกเพื่อขยายสลิปค่าธรรมเนียม"
                              >
                                <img
                                  src={slip.url}
                                  alt="สลิปค่าธรรมเนียม"
                                  className="h-9 w-9 object-cover"
                                />
                              </button>
                            )}
                            {fee.status === 'pending' && onAdminVerifyPlatformFee && (
                              <button
                                type="button"
                                disabled={busyFeeId === m.id}
                                onClick={async () => {
                                  setBusyFeeId(m.id);
                                  try {
                                    await onAdminVerifyPlatformFee(m, false);
                                  } finally {
                                    setBusyFeeId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                              >
                                {busyFeeId === m.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="h-3 w-3" />
                                )}
                                ชำระแล้ว
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="flex flex-wrap gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              m.stage1.status === 'verified'
                                ? 'bg-emerald-100 text-emerald-800'
                                : m.stage1.slip
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            งวด 1 {m.stage1.status === 'verified' ? '✓' : m.stage1.slip ? 'มีสลิป' : 'รอ'}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              m.stage2.status === 'verified'
                                ? 'bg-emerald-100 text-emerald-800'
                                : m.stage2.sitePhotos.length > 0 || m.stage2.slip
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            งวด 2{' '}
                            {m.stage2.status === 'verified'
                              ? '✓'
                              : m.stage2.slip
                              ? 'มีสลิป'
                              : m.stage2.sitePhotos.length > 0
                              ? 'มีรูป'
                              : 'รอ'}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              m.stage3.status === 'closed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : m.stage3.completionPhotos.length > 0 || m.stage3.slip
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            งวด 3{' '}
                            {m.stage3.status === 'closed'
                              ? '✓'
                              : m.stage3.slip
                              ? 'มีสลิป'
                              : m.stage3.completionPhotos.length > 0
                              ? 'มีรูป'
                              : 'รอ'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-bold ${summary.badgeClass}`}
                        >
                          {m.overallStatus === 'disputed' ? (
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                          ) : m.overallStatus === 'completed' ? (
                            <CheckCircle2 className="h-3 w-3 shrink-0" />
                          ) : (
                            <Clock className="h-3 w-3 shrink-0" />
                          )}
                          {summary.shortLabel}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={!job}
                          onClick={() => job && onOpenMilestone(job)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-40"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          เปิดดู / จัดการ
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/30"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={lightboxUrl}
            alt="ขยายสลิปค่าธรรมเนียม"
            className="max-h-[85vh] w-auto rounded-lg object-contain"
          />
        </div>
      )}
    </div>
  );
}
