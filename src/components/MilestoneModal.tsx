import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  Lock,
  MessageSquare,
  QrCode,
  ShieldCheck,
  Star,
  Upload,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  JobPost,
  MilestoneFileRef,
  MilestoneRecord,
  PlatformPaymentSettings,
} from '../types';
import { buildPromptPayPayload } from '../utils/membership';
import {
  MILESTONE_SAFETY_NOTICE,
  PLATFORM_FEE_PROTECTION_NOTICE,
  PLATFORM_FEE_STATUS_META,
  calculateMilestoneSplit,
  calculatePlatformFee,
  getMilestoneSummaryLabel,
  isSafeStorageUrl,
  resolveMilestonePlatformFee,
  uploadMilestoneFile,
} from '../utils/milestones';
import { formatThaiCurrency, formatThaiDate } from '../utils/storage';

export type MilestoneViewerRole = 'customer' | 'technician' | 'admin';

export interface MilestoneModalProps {
  job: JobPost;
  milestone: MilestoneRecord | null;
  viewerRole: MilestoneViewerRole;
  currentUserUid: string;
  onClose: () => void;
  onCreateMilestone: (payload: {
    job: JobPost;
    totalAmount: number;
  }) => Promise<boolean>;
  onUpdateTechBank: (
    milestone: MilestoneRecord,
    bankInfo: {
      techBankName: string;
      techBankAccountName: string;
      techBankAccountNumber: string;
      techPromptPayId: string;
    }
  ) => Promise<boolean>;
  onSubmitStageSlip: (
    milestone: MilestoneRecord,
    stage: 1 | 2 | 3,
    slip: MilestoneFileRef,
    transferNote: string
  ) => Promise<boolean>;
  onTechConfirmStage1: (milestone: MilestoneRecord) => Promise<boolean>;
  onTechSubmitStagePhotos: (
    milestone: MilestoneRecord,
    stage: 2 | 3,
    photos: MilestoneFileRef[],
    note: string
  ) => Promise<boolean>;
  platformPayment?: PlatformPaymentSettings | null;
  onSubmitPlatformFeeSlip?: (
    milestone: MilestoneRecord,
    slip: MilestoneFileRef,
    note: string
  ) => Promise<boolean>;
  onAdminVerifyPlatformFee?: (
    milestone: MilestoneRecord,
    alsoVerifyStage1?: boolean,
    adminNote?: string
  ) => Promise<boolean>;
  onAdminVerifyStage: (
    milestone: MilestoneRecord,
    stage: 1 | 2 | 3,
    adminNote: string
  ) => Promise<boolean>;
  onOpenDispute: (
    milestone: MilestoneRecord,
    role: 'customer' | 'technician',
    reason: string
  ) => Promise<boolean>;
  onAdminResolveDispute: (
    milestone: MilestoneRecord,
    outcome: 'resume' | 'close',
    adminNote: string
  ) => Promise<boolean>;
  onOpenReview?: () => void;
  hasReviewed?: boolean;
  onOpenJobChat?: (job: JobPost) => void;
  onOpenAdminChat?: (draftText?: string) => void;
  onNotify?: (text: string, tone?: 'success' | 'info' | 'warning') => void;
}

function FileThumbnail({
  file,
  onPreview,
}: {
  file: MilestoneFileRef;
  onPreview: (url: string, label: string) => void;
}) {
  const safe = isSafeStorageUrl(file.url);
  const isPdf = file.contentType === 'application/pdf';
  if (!safe) return null;

  if (isPdf) {
    return (
      <a
        href={file.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-50"
      >
        <FileText className="h-4 w-4 text-red-600" />
        <span className="max-w-[160px] truncate">{file.name}</span>
        <ExternalLink className="h-3 w-3 shrink-0" />
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onPreview(file.url, file.name)}
      className="group relative h-20 w-20 overflow-hidden rounded-lg border border-gray-200 bg-gray-100 transition-colors hover:border-sky-500"
      title={file.name}
    >
      <img src={file.url} alt={file.name} className="h-full w-full object-cover" />
    </button>
  );
}

export function MilestoneModal({
  job,
  milestone,
  viewerRole,
  currentUserUid,
  onClose,
  onCreateMilestone,
  onUpdateTechBank,
  onSubmitStageSlip,
  onTechConfirmStage1,
  onTechSubmitStagePhotos,
  platformPayment = null,
  onSubmitPlatformFeeSlip,
  onAdminVerifyPlatformFee,
  onAdminVerifyStage,
  onOpenDispute,
  onAdminResolveDispute,
  onOpenReview,
  hasReviewed = false,
  onOpenJobChat,
  onOpenAdminChat,
  onNotify,
}: MilestoneModalProps) {
  const [totalAmountInput, setTotalAmountInput] = useState(
    String(milestone?.totalAmount || job.budget || '')
  );
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [lightbox, setLightbox] = useState<{ url: string; label: string } | null>(null);

  // Tech bank form
  const [showBankForm, setShowBankForm] = useState(false);
  const [bankName, setBankName] = useState(milestone?.techBankName || '');
  const [bankAccountName, setBankAccountName] = useState(milestone?.techBankAccountName || '');
  const [bankAccountNumber, setBankAccountNumber] = useState(
    milestone?.techBankAccountNumber || ''
  );
  const [promptPayId, setPromptPayId] = useState(milestone?.techPromptPayId || '');

  // Notes per stage
  const [slipNote1, setSlipNote1] = useState('');
  const [slipNote2, setSlipNote2] = useState('');
  const [slipNote3, setSlipNote3] = useState('');
  const [feeNoteInput, setFeeNoteInput] = useState('');
  const [stage2Note, setStage2Note] = useState(milestone?.stage2.techNote || '');
  const [stage3Note, setStage3Note] = useState(milestone?.stage3.warrantyNote || '');
  const [stage2PendingFiles, setStage2PendingFiles] = useState<MilestoneFileRef[]>([]);
  const [stage3PendingFiles, setStage3PendingFiles] = useState<MilestoneFileRef[]>([]);
  const [adminNoteInput, setAdminNoteInput] = useState(milestone?.adminNote || '');

  // Dispute box
  const [showDisputeBox, setShowDisputeBox] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');

  const splitPreview = calculateMilestoneSplit(Number(totalAmountInput) || 0);
  const feePreview = calculatePlatformFee(splitPreview.totalAmount);
  const activeFee = milestone ? resolveMilestonePlatformFee(milestone) : null;
  const activeFeeQrPayload =
    activeFee && activeFee.amount > 0 && platformPayment?.promptPayId
      ? buildPromptPayPayload(platformPayment.promptPayId, activeFee.amount)
      : null;
  const summary = milestone ? getMilestoneSummaryLabel(milestone) : null;
  const isCompleted =
    milestone?.overallStatus === 'completed' || milestone?.stage3.status === 'closed';
  const isDisputed = milestone?.overallStatus === 'disputed';

  const handleUploadSingleSlip = async (stage: 1 | 2 | 3, file: File | undefined) => {
    if (!file || !milestone) return;
    setErrorMsg('');
    setBusyKey(`slip-${stage}`);
    try {
      const uploaded = await uploadMilestoneFile(
        file,
        milestone.jobId,
        currentUserUid,
        `stage${stage}_slip`
      );
      const note = stage === 1 ? slipNote1 : stage === 2 ? slipNote2 : slipNote3;
      const ok = await onSubmitStageSlip(milestone, stage, uploaded, note.trim());
      if (ok) {
        if (stage === 1) setSlipNote1('');
        if (stage === 2) setSlipNote2('');
        if (stage === 3) setSlipNote3('');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดสลิปได้';
      setErrorMsg(msg);
      onNotify?.(msg, 'warning');
    } finally {
      setBusyKey(null);
    }
  };

  const handleUploadStagePhotoList = async (stage: 2 | 3, files: FileList | null) => {
    if (!files || files.length === 0 || !milestone) return;
    setErrorMsg('');
    setBusyKey(`photo-upload-${stage}`);
    try {
      const uploadedList: MilestoneFileRef[] = [];
      for (const file of Array.from(files).slice(0, 5)) {
        const ref = await uploadMilestoneFile(
          file,
          milestone.jobId,
          currentUserUid,
          `stage${stage}_evidence`
        );
        uploadedList.push(ref);
      }
      if (stage === 2) {
        setStage2PendingFiles((prev) => [...prev, ...uploadedList].slice(0, 6));
      } else {
        setStage3PendingFiles((prev) => [...prev, ...uploadedList].slice(0, 6));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดรูปหลักฐานได้';
      setErrorMsg(msg);
      onNotify?.(msg, 'warning');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveBankInfo = async () => {
    if (!milestone) return;
    if (!bankName.trim() && !promptPayId.trim()) {
      setErrorMsg('กรุณากรอกชื่อธนาคารและเลขบัญชี หรือเบอร์ PromptPay อย่างน้อย 1 ช่อง');
      return;
    }
    setErrorMsg('');
    setBusyKey('bank');
    try {
      const ok = await onUpdateTechBank(milestone, {
        techBankName: bankName.trim(),
        techBankAccountName: bankAccountName.trim(),
        techBankAccountNumber: bankAccountNumber.trim(),
        techPromptPayId: promptPayId.trim(),
      });
      if (ok) setShowBankForm(false);
    } finally {
      setBusyKey(null);
    }
  };

  const hasTechBank = Boolean(
    milestone?.techBankAccountNumber || milestone?.techPromptPayId
  );

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="milestone-modal-title"
      >
        <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-gray-200 bg-blue-900 px-5 py-4 text-white sm:px-6">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <ShieldCheck className="h-5 w-5 shrink-0 text-sky-300" />
                <h2 id="milestone-modal-title" className="text-base font-bold sm:text-lg">
                  ติดตามงานและแบ่งจ่าย 30/40/30
                </h2>
                {summary && (
                  <span
                    className={`rounded border px-2 py-0.5 text-[11px] font-bold ${summary.badgeClass}`}
                  >
                    {summary.shortLabel}
                  </span>
                )}
              </div>
              <p className="mt-1 truncate text-xs text-blue-100 sm:text-sm">
                {job.title} · ช่าง: {milestone?.technicianName || job.selectedTechnicianName}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {onOpenJobChat && (
                <button
                  type="button"
                  onClick={() => onOpenJobChat(job)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">แชตประจำงาน</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="ปิดหน้าต่าง"
                className="rounded-lg p-1.5 text-blue-100 hover:bg-white/15 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 pb-8 sm:px-6">
            {/* Mandatory safety alert */}
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950 sm:text-sm">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <p className="font-medium">{MILESTONE_SAFETY_NOTICE}</p>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
                {errorMsg}
              </div>
            )}

            {/* Case 1: Not created yet */}
            {!milestone ? (
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-5">
                <h3 className="text-sm font-bold text-slate-900">
                  เปิดใบติดตามงานและแบ่งจ่าย 3 งวด (30 / 40 / 30)
                </h3>
                <p className="mt-1 text-xs text-gray-600">
                  แพลตฟอร์มไม่ได้รับพักเงินเอง ลูกค้าโอนเงินตรงเข้าบัญชีช่างทุกงวด และอัปโหลดหลักฐานให้แอดมินตรวจสอบ
                </p>

                <div className="mt-4 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700">
                      มูลค่างานรวมที่ตกลงกัน (บาท)
                    </label>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={totalAmountInput}
                      onChange={(e) => setTotalAmountInput(e.target.value)}
                      placeholder="เช่น 15000"
                      className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 tabular-nums focus:border-sky-600 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-2 rounded-xl border border-gray-200 bg-white p-4 text-xs sm:text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-gray-600">งวดที่ 1 (30%)</span>
                      <span className="font-bold text-blue-900 tabular-nums">
                        {formatThaiCurrency(splitPreview.stage1Amount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-gray-600">งวดที่ 2 (40%)</span>
                      <span className="font-bold text-blue-900 tabular-nums">
                        {formatThaiCurrency(splitPreview.stage2Amount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-gray-600">งวดที่ 3 (30%)</span>
                      <span className="font-bold text-emerald-700 tabular-nums">
                        {formatThaiCurrency(splitPreview.stage3Amount)}
                      </span>
                    </div>
                    <div className="border-t border-gray-200 pt-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          ค่าธรรมเนียมแพลตฟอร์ม (ช่างเป็นผู้ชำระ)
                        </span>
                        <div className="flex items-center gap-2">
                          {feePreview.badgeText && (
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                                feePreview.isExempt
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                  : 'border-sky-200 bg-sky-50 text-sky-900'
                              }`}
                            >
                              {feePreview.badgeText}
                            </span>
                          )}
                          <span className="font-extrabold text-slate-900 tabular-nums">
                            {formatThaiCurrency(feePreview.amount)}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1 text-[11px] text-gray-500">{feePreview.description}</p>
                    </div>
                  </div>
                  <p className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] leading-relaxed text-sky-950">
                    {PLATFORM_FEE_PROTECTION_NOTICE}
                  </p>
                  <button
                    type="button"
                    disabled={busyKey === 'create' || splitPreview.totalAmount < 1}
                    onClick={async () => {
                      setErrorMsg('');
                      setBusyKey('create');
                      try {
                        await onCreateMilestone({ job, totalAmount: splitPreview.totalAmount });
                      } finally {
                        setBusyKey(null);
                      }
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
                  >
                    {busyKey === 'create' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" />
                    )}
                    เปิดระบบติดตามงาน 30/40/30
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Split & Platform Fee overview strip */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                    <p className="text-[11px] font-semibold text-gray-500">งวด 1 · มัดจำ (30%)</p>
                    <p className="mt-0.5 text-base font-bold text-blue-900 tabular-nums">
                      {formatThaiCurrency(milestone.stage1Amount)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                    <p className="text-[11px] font-semibold text-gray-500">งวด 2 · หน้างาน (40%)</p>
                    <p className="mt-0.5 text-base font-bold text-blue-900 tabular-nums">
                      {formatThaiCurrency(milestone.stage2Amount)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                    <p className="text-[11px] font-semibold text-gray-500">งวด 3 · ส่งมอบ (30%)</p>
                    <p className="mt-0.5 text-base font-bold text-emerald-700 tabular-nums">
                      {formatThaiCurrency(milestone.stage3Amount)}
                    </p>
                  </div>
                  {activeFee && (
                    <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <p className="text-[11px] font-semibold text-sky-900">ค่าธรรมเนียม (ช่าง)</p>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                            PLATFORM_FEE_STATUS_META[activeFee.status].badgeClass
                          }`}
                        >
                          {PLATFORM_FEE_STATUS_META[activeFee.status].label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
                        {activeFee.amount === 0 ? 'ฟรี' : formatThaiCurrency(activeFee.amount)}
                      </p>
                      {activeFee.calc.isCapped && (
                        <p className="text-[10px] font-medium text-sky-800">เหมาจ่ายสูงสุด 1,500 บ.</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Protection & Level count policy notice */}
                <p className="rounded-lg border border-sky-200 bg-sky-50/60 px-3.5 py-2.5 text-[11px] leading-relaxed text-sky-950">
                  {PLATFORM_FEE_PROTECTION_NOTICE}
                </p>

                {/* Platform Fee Payment Card (when fee > 0) */}
                {activeFee && activeFee.amount > 0 && (
                  <div
                    className={`rounded-xl border p-4 ${
                      activeFee.status === 'paid'
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-amber-300 bg-amber-50/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          ชำระค่าธรรมเนียมเปิดงาน (ช่างเป็นผู้ชำระ) ·{' '}
                          <span className="tabular-nums text-blue-900">
                            {formatThaiCurrency(activeFee.amount)}
                          </span>
                        </h3>
                        <p className="text-[11px] text-gray-600">{activeFee.calc.description}</p>
                      </div>
                      <span
                        className={`rounded border px-2 py-0.5 text-[11px] font-bold ${
                          PLATFORM_FEE_STATUS_META[activeFee.status].badgeClass
                        }`}
                      >
                        {PLATFORM_FEE_STATUS_META[activeFee.status].label}
                      </span>
                    </div>

                    {/* Uploaded fee slip */}
                    {milestone.platformFeeSlip && (
                      <div className="mt-3 flex flex-wrap items-start gap-3">
                        <FileThumbnail
                          file={milestone.platformFeeSlip}
                          onPreview={(url, label) => setLightbox({ url, label })}
                        />
                        <div className="space-y-0.5 text-xs text-gray-600">
                          <p className="font-semibold text-slate-800">สลิปชำระค่าธรรมเนียมแพลตฟอร์ม</p>
                          {milestone.platformFeeNote && <p>{milestone.platformFeeNote}</p>}
                          {milestone.platformFeeSubmittedAt && (
                            <p className="text-[11px] text-gray-500">
                              ช่างส่งเมื่อ {formatThaiDate(milestone.platformFeeSubmittedAt)}
                            </p>
                          )}
                          {milestone.platformFeeVerifiedAt && (
                            <p className="text-[11px] font-medium text-emerald-700">
                              แอดมินยืนยันชำระแล้ว ·{' '}
                              {formatThaiDate(milestone.platformFeeVerifiedAt)}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Technician PromptPay QR + slip upload */}
                    {viewerRole === 'technician' &&
                      activeFee.status !== 'paid' &&
                      onSubmitPlatformFeeSlip && (
                        <div className="mt-3 grid grid-cols-1 gap-4 rounded-xl border border-amber-200 bg-white p-3.5 sm:grid-cols-[auto,1fr]">
                          <div className="flex flex-col items-center justify-center rounded-lg border border-sky-200 bg-sky-50/50 p-3 text-center">
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-900">
                              <QrCode className="h-3.5 w-3.5" />
                              PromptPay แพลตฟอร์ม
                            </span>
                            {activeFeeQrPayload ? (
                              <div className="mt-2 rounded-lg border border-gray-200 bg-white p-2">
                                <QRCodeSVG value={activeFeeQrPayload} size={120} level="M" />
                              </div>
                            ) : (
                              <div className="mt-2 flex h-28 w-28 items-center justify-center rounded-lg border border-dashed border-gray-300 bg-white p-2 text-[10px] text-gray-500">
                                แอดมินยังไม่ตั้งค่า PromptPay
                              </div>
                            )}
                            {platformPayment?.promptPayId && (
                              <p className="mt-1.5 text-[11px] font-semibold text-slate-800 tabular-nums">
                                {platformPayment.promptPayId}
                              </p>
                            )}
                            {platformPayment?.accountName && (
                              <p className="text-[10px] text-gray-600">
                                {platformPayment.accountName}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-col justify-center space-y-2.5">
                            <p className="text-xs text-gray-700">
                              สแกน PromptPay ด้านซ้ายยอด{' '}
                              <strong className="tabular-nums text-blue-900">
                                {formatThaiCurrency(activeFee.amount)}
                              </strong>{' '}
                              แล้วอัปโหลดสลิปเพื่อให้แอดมินตรวจสอบพร้อมงวดที่ 1
                            </p>
                            <input
                              type="text"
                              value={feeNoteInput}
                              onChange={(e) => setFeeNoteInput(e.target.value)}
                              placeholder="หมายเหตุการโอน / เวลาโอน (ไม่บังคับ)"
                              className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
                            />
                            <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                              {busyKey === 'fee-slip' ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Upload className="h-3.5 w-3.5" />
                              )}
                              {milestone.platformFeeSlip
                                ? 'อัปโหลดสลิปค่าธรรมเนียมใหม่'
                                : 'อัปโหลดสลิปค่าธรรมเนียม'}
                              <input
                                type="file"
                                accept="image/*,application/pdf"
                                className="hidden"
                                disabled={busyKey === 'fee-slip'}
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!file) return;
                                  setErrorMsg('');
                                  setBusyKey('fee-slip');
                                  try {
                                    const uploaded = await uploadMilestoneFile(
                                      file,
                                      milestone.jobId,
                                      currentUserUid,
                                      'platform_fee_slip'
                                    );
                                    const ok = await onSubmitPlatformFeeSlip(
                                      milestone,
                                      uploaded,
                                      feeNoteInput.trim()
                                    );
                                    if (ok) setFeeNoteInput('');
                                  } catch (err) {
                                    const msg =
                                      err instanceof Error
                                        ? err.message
                                        : 'ไม่สามารถอัปโหลดสลิปค่าธรรมเนียมได้';
                                    setErrorMsg(msg);
                                    onNotify?.(msg, 'warning');
                                  } finally {
                                    setBusyKey(null);
                                  }
                                }}
                              />
                            </label>
                          </div>
                        </div>
                      )}

                    {/* Admin verify platform fee button */}
                    {viewerRole === 'admin' &&
                      activeFee.status !== 'paid' &&
                      onAdminVerifyPlatformFee && (
                        <div className="mt-3">
                          <button
                            type="button"
                            disabled={busyKey === 'verify-fee'}
                            onClick={async () => {
                              setBusyKey('verify-fee');
                              try {
                                await onAdminVerifyPlatformFee(
                                  milestone,
                                  false,
                                  adminNoteInput.trim()
                                );
                              } finally {
                                setBusyKey(null);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {busyKey === 'verify-fee' ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            ยืนยันค่าธรรมเนียมชำระแล้ว ({formatThaiCurrency(activeFee.amount)})
                          </button>
                        </div>
                      )}
                  </div>
                )}

                {/* Technician direct payout info */}
                <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-sky-900 sm:text-sm">
                      <Building2 className="h-4 w-4 shrink-0 text-sky-700" />
                      <span>บัญชีรับเงินตรงของช่าง (โอนตรงให้ช่างตามงวด)</span>
                    </div>
                    {(viewerRole === 'technician' || viewerRole === 'admin') && !isCompleted && (
                      <button
                        type="button"
                        onClick={() => setShowBankForm((v) => !v)}
                        className="text-xs font-semibold text-blue-900 underline underline-offset-2 hover:text-sky-700"
                      >
                        {showBankForm ? 'ยกเลิก' : hasTechBank ? 'แก้ไขบัญชีรับเงิน' : 'กรอกบัญชีรับเงิน'}
                      </button>
                    )}
                  </div>

                  {showBankForm ? (
                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="ชื่อธนาคาร เช่น กสิกรไทย"
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs focus:border-sky-600 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={bankAccountName}
                        onChange={(e) => setBankAccountName(e.target.value)}
                        placeholder="ชื่อบัญชี"
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs focus:border-sky-600 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={bankAccountNumber}
                        onChange={(e) => setBankAccountNumber(e.target.value)}
                        placeholder="เลขบัญชีธนาคาร"
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs tabular-nums focus:border-sky-600 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={promptPayId}
                        onChange={(e) => setPromptPayId(e.target.value)}
                        placeholder="เบอร์ PromptPay (ถ้ามี)"
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs tabular-nums focus:border-sky-600 focus:outline-none"
                      />
                      <div className="sm:col-span-2">
                        <button
                          type="button"
                          disabled={busyKey === 'bank'}
                          onClick={handleSaveBankInfo}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                        >
                          {busyKey === 'bank' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          บันทึกบัญชีรับเงินช่าง
                        </button>
                      </div>
                    </div>
                  ) : hasTechBank ? (
                    <div className="mt-2 grid grid-cols-1 gap-1 text-xs text-slate-800 sm:grid-cols-2">
                      {milestone.techBankName && (
                        <p>
                          ธนาคาร: <strong>{milestone.techBankName}</strong>
                        </p>
                      )}
                      {milestone.techBankAccountName && (
                        <p>
                          ชื่อบัญชี: <strong>{milestone.techBankAccountName}</strong>
                        </p>
                      )}
                      {milestone.techBankAccountNumber && (
                        <p className="tabular-nums">
                          เลขบัญชี: <strong>{milestone.techBankAccountNumber}</strong>
                        </p>
                      )}
                      {milestone.techPromptPayId && (
                        <p className="tabular-nums">
                          PromptPay: <strong>{milestone.techPromptPayId}</strong>
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="mt-1.5 text-xs text-gray-600">
                      ช่างยังไม่ได้ระบุเลขบัญชีรับเงินในระบบ สามารถสอบถามผ่านแชต/โทรศัพท์หรือให้ช่างกด &ldquo;กรอกบัญชีรับเงิน&rdquo; ด้านบน
                    </p>
                  )}
                </div>

                {/* Dispute Banner */}
                {isDisputed && (
                  <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-900">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                      <div className="space-y-1">
                        <p className="font-bold">
                          แจ้งปัญหา / ขอแอดมินช่วยตรวจสอบ (โดย
                          {milestone.disputeByRole === 'customer' ? 'ลูกค้า' : 'ช่าง'})
                        </p>
                        <p>{milestone.disputeReason}</p>
                        {milestone.disputeAt && (
                          <p className="text-[11px] text-red-700">
                            เมื่อ {formatThaiDate(milestone.disputeAt)}
                          </p>
                        )}
                      </div>
                    </div>
                    {viewerRole !== 'admin' && onOpenAdminChat && (
                      <div className="mt-3">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenAdminChat(
                              `ติดตามคำร้องแจ้งปัญหางาน "${job.title}": `
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          แชตติดต่อแอดมินโดยตรง
                        </button>
                      </div>
                    )}
                    {viewerRole === 'admin' && (
                      <div className="mt-3 space-y-2 border-t border-red-200 pt-3">
                        <textarea
                          rows={2}
                          value={adminNoteInput}
                          onChange={(e) => setAdminNoteInput(e.target.value)}
                          placeholder="บันทึกแนวทางการตรวจสอบหรือข้อสรุปของแอดมิน..."
                          className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-red-400 focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busyKey === 'resolve-resume'}
                            onClick={async () => {
                              setBusyKey('resolve-resume');
                              try {
                                await onAdminResolveDispute(milestone, 'resume', adminNoteInput.trim());
                              } finally {
                                setBusyKey(null);
                              }
                            }}
                            className="rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                          >
                            เคลียร์ข้อพิพาท · ดำเนินงานต่อ
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === 'resolve-close'}
                            onClick={async () => {
                              setBusyKey('resolve-close');
                              try {
                                await onAdminResolveDispute(milestone, 'close', adminNoteInput.trim());
                              } finally {
                                setBusyKey(null);
                              }
                            }}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            ปิดข้อพิพาทและปิดงาน
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {milestone.adminNote && !isDisputed && (
                  <div className="rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-700">
                    <strong>หมายเหตุจากแอดมิน:</strong> {milestone.adminNote}
                  </div>
                )}

                {/* Stage 1 Card (30%) */}
                <div
                  className={`rounded-xl border p-4 ${
                    milestone.stage1.status === 'verified'
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : 'border-gray-200 bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {milestone.stage1.status === 'verified' ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <Clock className="h-5 w-5 text-blue-900" />
                      )}
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          งวดที่ 1 (30% - มัดจำเปิดงาน) ·{' '}
                          <span className="tabular-nums text-blue-900">
                            {formatThaiCurrency(milestone.stage1Amount)}
                          </span>
                        </h3>
                        <p className="text-[11px] text-gray-500">
                          ลูกค้าแนบสลิป → ช่างกดยืนยันรับเงิน → แอดมินกดรับทราบ
                        </p>
                      </div>
                    </div>
                  </div>

                  {milestone.stage1.slip && (
                    <div className="mt-3 flex flex-wrap items-start gap-3">
                      <FileThumbnail
                        file={milestone.stage1.slip}
                        onPreview={(url, label) => setLightbox({ url, label })}
                      />
                      <div className="space-y-0.5 text-xs text-gray-600">
                        <p className="font-semibold text-slate-800">หลักฐานการโอนงวดที่ 1</p>
                        {milestone.stage1.transferNote && <p>{milestone.stage1.transferNote}</p>}
                        {milestone.stage1.customerSubmittedAt && (
                          <p className="text-[11px] text-gray-500">
                            ลูกค้าส่งเมื่อ {formatThaiDate(milestone.stage1.customerSubmittedAt)}
                          </p>
                        )}
                        {milestone.stage1.techConfirmedAt && (
                          <p className="text-[11px] font-medium text-emerald-700">
                            ช่างยืนยันรับเงินแล้ว · {formatThaiDate(milestone.stage1.techConfirmedAt)}
                          </p>
                        )}
                        {milestone.stage1.adminVerifiedAt && (
                          <p className="text-[11px] font-medium text-emerald-800">
                            แอดมินรับทราบแล้ว · {formatThaiDate(milestone.stage1.adminVerifiedAt)}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Stage 1 actions */}
                  {!isCompleted && !isDisputed && (
                    <div className="mt-3 space-y-2.5">
                      {milestone.stage1.status === 'pending_slip' && viewerRole === 'customer' && (
                        <div className="space-y-2 rounded-lg border border-sky-200 bg-sky-50/60 p-3">
                          <input
                            type="text"
                            value={slipNote1}
                            onChange={(e) => setSlipNote1(e.target.value)}
                            placeholder="หมายเหตุการโอน เช่น เวลาโอน / 4 ตัวท้ายบัญชี"
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
                          />
                          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                            {busyKey === 'slip-1' ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Upload className="h-3.5 w-3.5" />
                            )}
                            อัปโหลดสลิปโอนมัดจำ 30%
                            <input
                              type="file"
                              accept="image/*,application/pdf"
                              className="hidden"
                              disabled={busyKey === 'slip-1'}
                              onChange={(e) => {
                                void handleUploadSingleSlip(1, e.target.files?.[0]);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                      )}

                      {milestone.stage1.status === 'pending_tech_confirm' &&
                        viewerRole === 'technician' && (
                          <button
                            type="button"
                            disabled={busyKey === 'confirm-1'}
                            onClick={async () => {
                              setBusyKey('confirm-1');
                              try {
                                await onTechConfirmStage1(milestone);
                              } finally {
                                setBusyKey(null);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {busyKey === 'confirm-1' ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            ยืนยันได้รับเงินมัดจำ 30% แล้ว
                          </button>
                        )}

                      {milestone.stage1.status === 'pending_admin' && viewerRole === 'admin' && (
                        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                          <input
                            type="text"
                            value={adminNoteInput}
                            onChange={(e) => setAdminNoteInput(e.target.value)}
                            placeholder="หมายเหตุแอดมิน (ไม่บังคับ)"
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busyKey === 'verify-1'}
                              onClick={async () => {
                                setBusyKey('verify-1');
                                try {
                                  await onAdminVerifyStage(milestone, 1, adminNoteInput.trim());
                                } finally {
                                  setBusyKey(null);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              {busyKey === 'verify-1' ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              แอดมินกดรับทราบงวดที่ 1 (ปลดล็อกงวด 2)
                            </button>
                            {activeFee &&
                              activeFee.amount > 0 &&
                              activeFee.status !== 'paid' &&
                              onAdminVerifyPlatformFee && (
                                <button
                                  type="button"
                                  disabled={busyKey === 'verify-1-and-fee'}
                                  onClick={async () => {
                                    setBusyKey('verify-1-and-fee');
                                    try {
                                      await onAdminVerifyPlatformFee(
                                        milestone,
                                        true,
                                        adminNoteInput.trim()
                                      );
                                    } finally {
                                      setBusyKey(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                                >
                                  {busyKey === 'verify-1-and-fee' ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                  )}
                                  รับทราบงวด 1 + ยืนยันค่าธรรมเนียมแล้ว
                                </button>
                              )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Stage 2 Card (40%) */}
                <div
                  className={`rounded-xl border p-4 ${
                    milestone.stage2.status === 'verified'
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : milestone.stage2.status === 'locked'
                      ? 'border-gray-200 bg-gray-50 opacity-75'
                      : 'border-gray-200 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {milestone.stage2.status === 'verified' ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : milestone.stage2.status === 'locked' ? (
                      <Lock className="h-5 w-5 text-gray-400" />
                    ) : (
                      <Clock className="h-5 w-5 text-blue-900" />
                    )}
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        งวดที่ 2 (40% - ส่งมอบอุปกรณ์/หน้างาน) ·{' '}
                        <span className="tabular-nums text-blue-900">
                          {formatThaiCurrency(milestone.stage2Amount)}
                        </span>
                      </h3>
                      <p className="text-[11px] text-gray-500">
                        ช่างแนบรูปหน้างาน → ลูกค้าแนบสลิป → แอดมินกดรับทราบ
                      </p>
                    </div>
                  </div>

                  {milestone.stage2.sitePhotos.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      <p className="text-xs font-semibold text-slate-800">รูปอุปกรณ์ / หน้างาน</p>
                      <div className="flex flex-wrap gap-2">
                        {milestone.stage2.sitePhotos.map((f, i) => (
                          <FileThumbnail
                            key={`${f.path}-${i}`}
                            file={f}
                            onPreview={(url, label) => setLightbox({ url, label })}
                          />
                        ))}
                      </div>
                      {milestone.stage2.techNote && (
                        <p className="text-xs text-gray-600">{milestone.stage2.techNote}</p>
                      )}
                    </div>
                  )}

                  {milestone.stage2.slip && (
                    <div className="mt-3 flex flex-wrap items-start gap-3">
                      <FileThumbnail
                        file={milestone.stage2.slip}
                        onPreview={(url, label) => setLightbox({ url, label })}
                      />
                      <div className="space-y-0.5 text-xs text-gray-600">
                        <p className="font-semibold text-slate-800">หลักฐานการโอนงวดที่ 2</p>
                        {milestone.stage2.transferNote && <p>{milestone.stage2.transferNote}</p>}
                        {milestone.stage2.customerSubmittedAt && (
                          <p className="text-[11px] text-gray-500">
                            ลูกค้าส่งเมื่อ {formatThaiDate(milestone.stage2.customerSubmittedAt)}
                          </p>
                        )}
                        {milestone.stage2.adminVerifiedAt && (
                          <p className="text-[11px] font-medium text-emerald-800">
                            แอดมินรับทราบแล้ว · {formatThaiDate(milestone.stage2.adminVerifiedAt)}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {!isCompleted && !isDisputed && (
                    <div className="mt-3 space-y-2.5">
                      {milestone.stage2.status === 'pending_site_photo' &&
                        viewerRole === 'technician' && (
                          <div className="space-y-2.5 rounded-lg border border-blue-200 bg-blue-50/50 p-3">
                            <textarea
                              rows={2}
                              value={stage2Note}
                              onChange={(e) => setStage2Note(e.target.value)}
                              placeholder="รายละเอียดอุปกรณ์ที่นำส่ง / ความคืบหน้าหน้างาน"
                              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
                            />
                            {stage2PendingFiles.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {stage2PendingFiles.map((f, idx) => (
                                  <div key={`${f.path}-${idx}`} className="relative">
                                    <FileThumbnail
                                      file={f}
                                      onPreview={(url, label) => setLightbox({ url, label })}
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setStage2PendingFiles((prev) =>
                                          prev.filter((_, i) => i !== idx)
                                        )
                                      }
                                      className="absolute -right-1.5 -top-1.5 rounded-full bg-red-600 p-0.5 text-white"
                                      aria-label="ลบรูป"
                                    >
                                      <X className="h-3 w-3" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-900 bg-white px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-50">
                                {busyKey === 'photo-upload-2' ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Camera className="h-3.5 w-3.5" />
                                )}
                                เลือกรูปหน้างาน
                                <input
                                  type="file"
                                  accept="image/*,application/pdf"
                                  multiple
                                  className="hidden"
                                  disabled={busyKey === 'photo-upload-2'}
                                  onChange={(e) => {
                                    void handleUploadStagePhotoList(2, e.target.files);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                              <button
                                type="button"
                                disabled={
                                  busyKey === 'submit-stage2' || stage2PendingFiles.length === 0
                                }
                                onClick={async () => {
                                  setBusyKey('submit-stage2');
                                  try {
                                    const ok = await onTechSubmitStagePhotos(
                                      milestone,
                                      2,
                                      stage2PendingFiles,
                                      stage2Note.trim()
                                    );
                                    if (ok) setStage2PendingFiles([]);
                                  } finally {
                                    setBusyKey(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                              >
                                {busyKey === 'submit-stage2' && (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                )}
                                ส่งรูปหน้างาน ({stage2PendingFiles.length})
                              </button>
                            </div>
                          </div>
                        )}

                      {milestone.stage2.status === 'pending_slip' && viewerRole === 'customer' && (
                        <div className="space-y-2 rounded-lg border border-sky-200 bg-sky-50/60 p-3">
                          <input
                            type="text"
                            value={slipNote2}
                            onChange={(e) => setSlipNote2(e.target.value)}
                            placeholder="หมายเหตุการโอนงวดที่ 2"
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
                          />
                          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                            {busyKey === 'slip-2' ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Upload className="h-3.5 w-3.5" />
                            )}
                            อัปโหลดสลิปโอนงวดที่ 2 (40%)
                            <input
                              type="file"
                              accept="image/*,application/pdf"
                              className="hidden"
                              disabled={busyKey === 'slip-2'}
                              onChange={(e) => {
                                void handleUploadSingleSlip(2, e.target.files?.[0]);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                      )}

                      {milestone.stage2.status === 'pending_admin' && viewerRole === 'admin' && (
                        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                          <input
                            type="text"
                            value={adminNoteInput}
                            onChange={(e) => setAdminNoteInput(e.target.value)}
                            placeholder="หมายเหตุแอดมิน (ไม่บังคับ)"
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={busyKey === 'verify-2'}
                            onClick={async () => {
                              setBusyKey('verify-2');
                              try {
                                await onAdminVerifyStage(milestone, 2, adminNoteInput.trim());
                              } finally {
                                setBusyKey(null);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {busyKey === 'verify-2' ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            แอดมินกดรับทราบงวดที่ 2 (ปลดล็อกงวด 3)
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Stage 3 Card (30%) */}
                <div
                  className={`rounded-xl border p-4 ${
                    milestone.stage3.status === 'closed'
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : milestone.stage3.status === 'locked'
                      ? 'border-gray-200 bg-gray-50 opacity-75'
                      : 'border-gray-200 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {milestone.stage3.status === 'closed' ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : milestone.stage3.status === 'locked' ? (
                      <Lock className="h-5 w-5 text-gray-400" />
                    ) : (
                      <Clock className="h-5 w-5 text-blue-900" />
                    )}
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        งวดที่ 3 (30% - ส่งมอบงานเสร็จสมบูรณ์) ·{' '}
                        <span className="tabular-nums text-emerald-700">
                          {formatThaiCurrency(milestone.stage3Amount)}
                        </span>
                      </h3>
                      <p className="text-[11px] text-gray-500">
                        ช่างแนบรูปหลังติดตั้งและประกัน → ลูกค้าแนบสลิป → แอดมินกดปิดงาน
                      </p>
                    </div>
                  </div>

                  {milestone.stage3.completionPhotos.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      <p className="text-xs font-semibold text-slate-800">
                        รูปหลังติดตั้งและเอกสารรับประกัน
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {milestone.stage3.completionPhotos.map((f, i) => (
                          <FileThumbnail
                            key={`${f.path}-${i}`}
                            file={f}
                            onPreview={(url, label) => setLightbox({ url, label })}
                          />
                        ))}
                      </div>
                      {milestone.stage3.warrantyNote && (
                        <p className="text-xs text-gray-600">{milestone.stage3.warrantyNote}</p>
                      )}
                    </div>
                  )}

                  {milestone.stage3.slip && (
                    <div className="mt-3 flex flex-wrap items-start gap-3">
                      <FileThumbnail
                        file={milestone.stage3.slip}
                        onPreview={(url, label) => setLightbox({ url, label })}
                      />
                      <div className="space-y-0.5 text-xs text-gray-600">
                        <p className="font-semibold text-slate-800">หลักฐานการโอนงวดที่ 3 (สุดท้าย)</p>
                        {milestone.stage3.transferNote && <p>{milestone.stage3.transferNote}</p>}
                        {milestone.stage3.customerSubmittedAt && (
                          <p className="text-[11px] text-gray-500">
                            ลูกค้าส่งเมื่อ {formatThaiDate(milestone.stage3.customerSubmittedAt)}
                          </p>
                        )}
                        {milestone.stage3.adminClosedAt && (
                          <p className="text-[11px] font-medium text-emerald-800">
                            แอดมินปิดงานสมบูรณ์แล้ว · {formatThaiDate(milestone.stage3.adminClosedAt)}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {!isCompleted && !isDisputed && (
                    <div className="mt-3 space-y-2.5">
                      {milestone.stage3.status === 'pending_completion_photo' &&
                        viewerRole === 'technician' && (
                          <div className="space-y-2.5 rounded-lg border border-blue-200 bg-blue-50/50 p-3">
                            <textarea
                              rows={2}
                              value={stage3Note}
                              onChange={(e) => setStage3Note(e.target.value)}
                              placeholder="รายละเอียดงานที่ส่งมอบและเงื่อนไขการรับประกัน"
                              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
                            />
                            {stage3PendingFiles.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {stage3PendingFiles.map((f, idx) => (
                                  <div key={`${f.path}-${idx}`} className="relative">
                                    <FileThumbnail
                                      file={f}
                                      onPreview={(url, label) => setLightbox({ url, label })}
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setStage3PendingFiles((prev) =>
                                          prev.filter((_, i) => i !== idx)
                                        )
                                      }
                                      className="absolute -right-1.5 -top-1.5 rounded-full bg-red-600 p-0.5 text-white"
                                      aria-label="ลบรูป"
                                    >
                                      <X className="h-3 w-3" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-900 bg-white px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-50">
                                {busyKey === 'photo-upload-3' ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Camera className="h-3.5 w-3.5" />
                                )}
                                เลือกรูปหลังติดตั้ง/ประกัน
                                <input
                                  type="file"
                                  accept="image/*,application/pdf"
                                  multiple
                                  className="hidden"
                                  disabled={busyKey === 'photo-upload-3'}
                                  onChange={(e) => {
                                    void handleUploadStagePhotoList(3, e.target.files);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                              <button
                                type="button"
                                disabled={
                                  busyKey === 'submit-stage3' || stage3PendingFiles.length === 0
                                }
                                onClick={async () => {
                                  setBusyKey('submit-stage3');
                                  try {
                                    const ok = await onTechSubmitStagePhotos(
                                      milestone,
                                      3,
                                      stage3PendingFiles,
                                      stage3Note.trim()
                                    );
                                    if (ok) setStage3PendingFiles([]);
                                  } finally {
                                    setBusyKey(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                              >
                                {busyKey === 'submit-stage3' && (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                )}
                                ส่งมอบงานและใบรับประกัน ({stage3PendingFiles.length})
                              </button>
                            </div>
                          </div>
                        )}

                      {milestone.stage3.status === 'pending_slip' && viewerRole === 'customer' && (
                        <div className="space-y-2 rounded-lg border border-sky-200 bg-sky-50/60 p-3">
                          <input
                            type="text"
                            value={slipNote3}
                            onChange={(e) => setSlipNote3(e.target.value)}
                            placeholder="หมายเหตุการโอนงวดที่ 3 (สุดท้าย)"
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
                          />
                          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                            {busyKey === 'slip-3' ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Upload className="h-3.5 w-3.5" />
                            )}
                            อัปโหลดสลิปโอนงวดที่ 3 (30%)
                            <input
                              type="file"
                              accept="image/*,application/pdf"
                              className="hidden"
                              disabled={busyKey === 'slip-3'}
                              onChange={(e) => {
                                void handleUploadSingleSlip(3, e.target.files?.[0]);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                      )}

                      {milestone.stage3.status === 'pending_admin' && viewerRole === 'admin' && (
                        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                          <input
                            type="text"
                            value={adminNoteInput}
                            onChange={(e) => setAdminNoteInput(e.target.value)}
                            placeholder="หมายเหตุการปิดงาน (ไม่บังคับ)"
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={busyKey === 'verify-3'}
                            onClick={async () => {
                              setBusyKey('verify-3');
                              try {
                                await onAdminVerifyStage(milestone, 3, adminNoteInput.trim());
                              } finally {
                                setBusyKey(null);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {busyKey === 'verify-3' ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            แอดมินกดปิดงาน (ปลดล็อกรีวิว 2 ทาง)
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Review unlocked banner when completed */}
                {isCompleted && viewerRole !== 'admin' && (
                  <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4 sm:flex-row sm:items-center">
                    <div className="text-xs text-emerald-950">
                      <p className="font-bold">งานนี้ปิดครบทั้ง 3 งวดเรียบร้อยแล้ว</p>
                      <p className="mt-0.5 text-emerald-800">
                        เปิดสิทธิ์ให้คะแนนและรีวิว 2 ทางได้แล้วตอนนี้
                      </p>
                    </div>
                    {hasReviewed ? (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        รีวิวเรียบร้อยแล้ว
                      </span>
                    ) : (
                      onOpenReview && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenReview();
                          }}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600"
                        >
                          <Star className="h-3.5 w-3.5 fill-white" />
                          ให้คะแนนรีวิวเลย
                        </button>
                      )
                    )}
                  </div>
                )}

                {/* Dispute trigger for customer/tech */}
                {!isCompleted && !isDisputed && viewerRole !== 'admin' && (
                  <div className="border-t border-gray-200 pt-4">
                    {!showDisputeBox ? (
                      <button
                        type="button"
                        onClick={() => setShowDisputeBox(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        แจ้งปัญหา / ขอแอดมินช่วยตรวจสอบ
                      </button>
                    ) : (
                      <div className="space-y-2.5 rounded-xl border border-red-200 bg-red-50/50 p-3.5">
                        <p className="text-xs font-bold text-red-800">
                          ระบุรายละเอียดปัญหาเพื่อขอให้แอดมินช่วยตรวจสอบ
                        </p>
                        <textarea
                          rows={2}
                          value={disputeReason}
                          onChange={(e) => setDisputeReason(e.target.value)}
                          placeholder="เช่น โอนมัดจำแล้วช่างไม่ตอบกลับ หรืออุปกรณ์ไม่ตรงตามตกลง..."
                          className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-xs focus:border-red-500 focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busyKey === 'dispute' || !disputeReason.trim()}
                            onClick={async () => {
                              setBusyKey('dispute');
                              try {
                                const ok = await onOpenDispute(
                                  milestone,
                                  viewerRole,
                                  disputeReason.trim()
                                );
                                if (ok) {
                                  setShowDisputeBox(false);
                                  setDisputeReason('');
                                }
                              } finally {
                                setBusyKey(null);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            {busyKey === 'dispute' && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            ส่งคำร้องให้แอดมิน
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowDisputeBox(false)}
                            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                          >
                            ยกเลิก
                          </button>
                          {onOpenAdminChat && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenAdminChat(
                                  `ขอแอดมินช่วยตรวจสอบงาน "${job.title}": ${disputeReason.trim()}`
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                              แชตคุยกับแอดมิน
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="ปิดรูปภาพ"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/30"
          >
            <X className="h-6 w-6" />
          </button>
          <div className="max-h-[90vh] max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <img
              src={lightbox.url}
              alt={lightbox.label}
              className="max-h-[82vh] w-auto rounded-lg object-contain"
            />
            <p className="mt-2 text-center text-xs text-white/80">{lightbox.label}</p>
          </div>
        </div>
      )}
    </>
  );
}
