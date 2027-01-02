import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  MessageSquare,
  Pencil,
  Phone,
  RotateCcw,
  ShieldCheck,
  Unlock,
  User,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { CATEGORY_MAP } from '../data/seed';
import {
  ApplicationStatus,
  EscrowPayment,
  JobApplication,
  JobPost,
  MilestoneRecord,
  TechnicianProfile,
} from '../types';
import { ESCROW_STATUS_META } from '../utils/escrow';
import { getMilestoneSummaryLabel } from '../utils/milestones';
import { formatThaiCurrency, formatThaiDate } from '../utils/storage';
import { SmartImage } from './SmartImage';

interface JobApplicantsModalProps {
  job: JobPost | null;
  applications: JobApplication[];
  technicians: TechnicianProfile[];
  canManage: boolean;
  onClose: () => void;
  onViewTechnician: (tech: TechnicianProfile) => void;
  onSelectApplicant: (job: JobPost, application: JobApplication) => Promise<void> | void;
  onUnselectApplicant: (job: JobPost) => Promise<void> | void;
  onEditJob?: (job: JobPost) => void;
  onToggleJobStatus?: (jobId: string) => void;
  escrow?: EscrowPayment | null;
  onOpenEscrow?: (job: JobPost) => void;
  milestone?: MilestoneRecord | null;
  onOpenMilestone?: (job: JobPost) => void;
}

function getEffectiveAppStatus(job: JobPost, app: JobApplication): ApplicationStatus {
  if (app.status === 'accepted' || job.selectedApplicationId === app.id) {
    return 'accepted';
  }
  if (
    app.status === 'rejected' ||
    (job.selectedApplicationId && job.selectedApplicationId !== app.id)
  ) {
    return 'rejected';
  }
  return 'pending';
}

export function JobApplicantsModal({
  job,
  applications,
  technicians,
  canManage,
  onClose,
  onViewTechnician,
  onSelectApplicant,
  onUnselectApplicant,
  onEditJob,
  onToggleJobStatus,
  escrow = null,
  onOpenEscrow,
  milestone = null,
  onOpenMilestone,
}: JobApplicantsModalProps) {
  if (!job) return null;

  const jobApplications = applications.filter((app) => app.jobId === job.id);
  const isOpen = job.status === 'open';
  const hasSelection = Boolean(job.selectedApplicationId && job.selectedTechnicianName);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-applicants-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-6 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
              <span className="font-semibold text-sky-700">
                {CATEGORY_MAP[job.category].label}
              </span>
              <span className="text-gray-300" aria-hidden="true">
                ·
              </span>
              <span className="text-gray-500">{job.province}</span>
              <span className="text-gray-300" aria-hidden="true">
                ·
              </span>
              <span className="text-gray-500">{formatThaiDate(job.createdAt)}</span>
              <span className="text-gray-300" aria-hidden="true">
                ·
              </span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  hasSelection
                    ? 'text-emerald-700'
                    : isOpen
                    ? 'text-emerald-700'
                    : 'text-gray-500'
                }`}
              >
                {hasSelection ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    เลือกช่างแล้ว
                  </>
                ) : isOpen ? (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    เปิดรับสมัคร
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    ปิดรับสมัคร
                  </>
                )}
              </span>
            </div>
            <h2
              id="job-applicants-modal-title"
              className="mt-1 text-lg font-bold text-slate-900"
            >
              {job.title}
            </h2>
            <p className="mt-0.5 text-sm text-gray-600">
              งบประมาณ{' '}
              <span className="font-bold text-blue-900 tabular-nums">
                {formatThaiCurrency(job.budget)}
              </span>
              <span className="mx-2 text-gray-300" aria-hidden="true">
                ·
              </span>
              ผู้สมัครทั้งหมด{' '}
              <span className="font-semibold text-slate-900 tabular-nums">
                {jobApplications.length} ราย
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="shrink-0 rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Selected technician banner */}
        {hasSelection && (
          <div className="flex flex-col gap-3 border-b border-emerald-200 bg-emerald-50 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5 text-sm text-emerald-900">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <span>
                เลือกทีมช่างเรียบร้อยแล้ว:{' '}
                <strong className="font-bold">{job.selectedTechnicianName}</strong>
                <span className="ml-1.5 text-xs text-emerald-700">
                  (ระบบปิดรับสมัครงานนี้อัตโนมัติแล้ว)
                </span>
              </span>
            </div>
            {canManage && (
              <div className="flex flex-wrap items-center gap-2">
                {onOpenMilestone && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenMilestone(job);
                    }}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {milestone
                      ? `30/40/30: ${getMilestoneSummaryLabel(milestone).shortLabel}`
                      : 'ติดตามงาน 30/40/30'}
                  </button>
                )}
                {escrow && onOpenEscrow && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenEscrow(job);
                    }}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-900 bg-white px-3 py-1.5 text-xs font-semibold text-blue-900 transition-colors hover:bg-blue-50"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {`พักเงินเดิม: ${ESCROW_STATUS_META[escrow.status].shortLabel}`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onUnselectApplicant(job)}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start whitespace-nowrap rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 sm:self-auto"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  ยกเลิกการเลือก / เปิดรับใหม่
                </button>
              </div>
            )}
          </div>
        )}

        {/* Applicants list */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {jobApplications.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50/70 px-6 py-12 text-center">
              <Users className="mx-auto h-9 w-9 text-gray-400" strokeWidth={1.6} />
              <p className="mt-3 text-sm font-semibold text-slate-900">
                ยังไม่มีช่างสมัครรับงานนี้
              </p>
              <p className="mt-1 text-xs text-gray-500">
                เมื่อช่างหรือทีมช่างกดสมัครรับงาน ข้อมูลและข้อเสนอจะแสดงที่นี่ทันที
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {jobApplications.map((app) => {
                const tech = technicians.find((t) => t.id === app.technicianId);
                const status = getEffectiveAppStatus(job, app);
                const phone = app.technicianPhone || tech?.phone || '';
                const lineId = app.technicianLineId || tech?.lineId || '';
                const isTeam = tech?.type === 'team';

                return (
                  <article
                    key={app.id}
                    className={`rounded-2xl border p-4 transition-colors sm:p-5 ${
                      status === 'accepted'
                        ? 'border-emerald-300 bg-emerald-50/40'
                        : status === 'rejected'
                        ? 'border-gray-200 bg-gray-50/60 opacity-85'
                        : 'border-gray-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 flex-1 items-start gap-3.5">
                        {tech?.avatarUrl ? (
                          <SmartImage
                            src={tech.avatarUrl}
                            alt={app.technicianName}
                            fallbackLabel={app.technicianName.charAt(0)}
                            className="h-12 w-12 shrink-0 rounded-full border border-gray-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-900/10 text-base font-bold text-blue-900">
                            {app.technicianName.trim().charAt(0)}
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <h3 className="text-base font-bold text-slate-900">
                              {app.technicianName}
                            </h3>
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                status === 'accepted'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : status === 'rejected'
                                  ? 'bg-gray-200 text-gray-600'
                                  : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {status === 'accepted' ? (
                                <>
                                  <CheckCircle2 className="h-3 w-3" />
                                  ได้รับเลือกแล้ว
                                </>
                              ) : status === 'rejected' ? (
                                <>
                                  <XCircle className="h-3 w-3" />
                                  ไม่ได้รับเลือก
                                </>
                              ) : (
                                <>
                                  <Clock className="h-3 w-3" />
                                  รอพิจารณา
                                </>
                              )}
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600">
                            {tech && (
                              <span className="inline-flex items-center gap-1 font-medium text-blue-900">
                                {isTeam ? (
                                  <Users className="h-3.5 w-3.5" />
                                ) : (
                                  <User className="h-3.5 w-3.5" />
                                )}
                                {isTeam ? `ทีมช่าง ${tech.teamSize} คน` : 'ช่างคนเดียว'}
                              </span>
                            )}
                            {tech?.serviceArea && <span>พื้นที่: {tech.serviceArea}</span>}
                            <span>สมัครเมื่อ {formatThaiDate(app.createdAt)}</span>
                          </div>

                          {/* Proposal message */}
                          <div className="mt-3 flex items-start gap-2 rounded-xl bg-gray-50 px-3.5 py-2.5 text-sm text-gray-700">
                            <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                            <p className="leading-relaxed">
                              {app.message || 'สนใจรับงานนี้ครับ พร้อมเข้าสำรวจหน้างาน'}
                            </p>
                          </div>

                          {/* Contact row */}
                          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                            {phone && (
                              <a
                                href={`tel:${phone.replace(/[^0-9+]/g, '')}`}
                                className="inline-flex items-center gap-1.5 font-semibold text-blue-900 tabular-nums hover:text-sky-700"
                              >
                                <Phone className="h-3.5 w-3.5" />
                                โทร {phone}
                              </a>
                            )}
                            {lineId && (
                              <span className="text-gray-600">
                                LINE: <strong className="text-slate-800">{lineId}</strong>
                              </span>
                            )}
                            {tech && (
                              <button
                                type="button"
                                onClick={() => onViewTechnician(tech)}
                                className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:text-sky-800"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                ดูโปรไฟล์และผลงาน
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Selection action */}
                      {canManage && status !== 'accepted' && (
                        <div className="flex shrink-0 sm:flex-col sm:items-end">
                          <button
                            type="button"
                            onClick={() => onSelectApplicant(job, app)}
                            className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 sm:w-auto"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {hasSelection ? 'เปลี่ยนมาเลือกช่างรายนี้' : 'เลือกช่างรายนี้'}
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 bg-gray-50 px-6 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {canManage && onEditJob && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditJob(job);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-100"
              >
                <Pencil className="h-3.5 w-3.5" />
                แก้ไขรายละเอียดงาน
              </button>
            )}
            {canManage && onToggleJobStatus && !hasSelection && (
              <button
                type="button"
                onClick={() => onToggleJobStatus(job.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-100"
              >
                {isOpen ? (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    ปิดรับสมัคร
                  </>
                ) : (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    เปิดรับสมัครอีกครั้ง
                  </>
                )}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-gray-700 ring-1 ring-gray-300 transition-colors hover:bg-gray-100"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
}
