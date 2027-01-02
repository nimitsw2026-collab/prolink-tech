import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileCheck2,
  ImagePlus,
  Lock,
  ShieldCheck,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { EscrowPayment, EscrowSettings, JobPost } from '../types';
import {
  ESCROW_FIRST_PERCENT,
  ESCROW_SECOND_PERCENT,
  ESCROW_STATUS_META,
  calculateEscrowSplit,
  compressEscrowImage,
  isSafeImageUrl,
} from '../utils/escrow';
import { formatThaiCurrency, formatThaiDate } from '../utils/storage';

export type EscrowViewerRole = 'customer' | 'technician' | 'admin';

export interface EscrowModalProps {
  job: JobPost;
  escrow: EscrowPayment | null;
  escrowSettings: EscrowSettings | null;
  viewerRole: EscrowViewerRole;
  onClose: () => void;
  onCreateEscrow: (payload: {
    job: JobPost;
    totalAmount: number;
    depositSlipUrl?: string;
    depositTransferRef?: string;
    depositNote?: string;
  }) => Promise<boolean>;
  onSubmitDeposit: (payload: {
    escrow: EscrowPayment;
    depositSlipUrl: string;
    depositTransferRef: string;
    depositNote: string;
  }) => Promise<boolean>;
  onVerifyDeposit: (escrow: EscrowPayment, approved: boolean, note: string) => Promise<boolean>;
  onReleaseFirstTranche: (escrow: EscrowPayment, releaseRef: string) => Promise<boolean>;
  onSubmitDelivery: (payload: {
    escrow: EscrowPayment;
    deliveryNote: string;
    deliveryProofUrl?: string;
  }) => Promise<boolean>;
  onConfirmDelivery: (escrow: EscrowPayment) => Promise<boolean>;
  onReleaseSecondTranche: (escrow: EscrowPayment, releaseRef: string) => Promise<boolean>;
  onOpenDispute: (
    escrow: EscrowPayment,
    role: 'customer' | 'technician',
    reason: string
  ) => Promise<boolean>;
  onResolveDispute: (
    escrow: EscrowPayment,
    outcome: 'completed' | 'refunded',
    note: string
  ) => Promise<boolean>;
}

export function EscrowModal({
  job,
  escrow,
  escrowSettings,
  viewerRole,
  onClose,
  onCreateEscrow,
  onSubmitDeposit,
  onVerifyDeposit,
  onReleaseFirstTranche,
  onSubmitDelivery,
  onConfirmDelivery,
  onReleaseSecondTranche,
  onOpenDispute,
  onResolveDispute,
}: EscrowModalProps) {
  const [totalInput, setTotalInput] = useState(String(escrow?.totalAmount || job.budget || ''));
  const [transferRef, setTransferRef] = useState(escrow?.depositTransferRef || '');
  const [depositNote, setDepositNote] = useState(escrow?.depositNote || '');
  const [slipUrl, setSlipUrl] = useState(escrow?.depositSlipUrl || '');
  const [deliveryNote, setDeliveryNote] = useState(escrow?.deliveryNote || '');
  const [deliveryProofUrl, setDeliveryProofUrl] = useState(escrow?.deliveryProofUrl || '');
  const [adminRef, setAdminRef] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [localError, setLocalError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewImageUrl) {
          setPreviewImageUrl(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, previewImageUrl]);

  const activeAmount = escrow ? escrow.totalAmount : Number(totalInput) || 0;
  const split = calculateEscrowSplit(activeAmount);
  const statusMeta = escrow ? ESCROW_STATUS_META[escrow.status] : null;
  const hasBankAccount = Boolean(
    escrowSettings?.accountNumber?.trim() || escrowSettings?.promptPayId?.trim()
  );

  const handleCopyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800);
    } catch {
      // Ignore clipboard failure silently
    }
  };

  const handleImagePick = async (
    file: File | undefined,
    setter: (dataUrl: string) => void
  ) => {
    if (!file) return;
    setLocalError('');
    try {
      const compressed = await compressEscrowImage(file);
      setter(compressed);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดรูปภาพได้');
    }
  };

  const runAction = async (fn: () => Promise<boolean>) => {
    setLocalError('');
    setBusy(true);
    try {
      const ok = await fn();
      if (ok) {
        setAdminRef('');
        setAdminNote('');
        setDisputeOpen(false);
        setDisputeReason('');
      }
    } finally {
      setBusy(false);
    }
  };

  const activeStep = statusMeta?.step ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="escrow-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 bg-[#1E3A8A] px-5 py-4 text-white sm:px-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-200">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>ระบบพักเงินปลอดภัย (แบ่งจ่าย 70% / 30%)</span>
            </div>
            <h2
              id="escrow-modal-title"
              className="mt-1 truncate text-base font-bold sm:text-lg"
            >
              {job.title}
            </h2>
            <p className="mt-0.5 text-xs text-blue-100">
              ลูกค้า: {job.customerName}
              {job.selectedTechnicianName ? ` · ช่าง: ${job.selectedTechnicianName}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="shrink-0 rounded-lg p-1.5 text-blue-100 transition-colors hover:bg-white/15 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Status Banner */}
          {statusMeta && (
            <div className={`rounded-xl border px-4 py-3 ${statusMeta.badgeClass}`}>
              <div className="flex items-center gap-2 text-sm font-bold">
                {escrow?.status === 'completed' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : escrow?.status === 'disputed' ? (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                ) : escrow?.status === 'refunded' ? (
                  <XCircle className="h-4 w-4 shrink-0" />
                ) : (
                  <Clock className="h-4 w-4 shrink-0" />
                )}
                <span>{statusMeta.label}</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed opacity-90">{statusMeta.description}</p>
            </div>
          )}

          {/* 3-Step 70/30 Split Overview */}
          <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-800">
                สรุปยอดและเงื่อนไขการแบ่งชำระ 70% / 30%
              </p>
              <p className="text-sm font-bold text-blue-900 tabular-nums">
                ยอดรวม {formatThaiCurrency(split.totalAmount)}
              </p>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {/* Step 1 */}
              <div
                className={`rounded-lg border p-3 ${
                  activeStep >= 2
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : activeStep === 1
                    ? 'border-blue-300 bg-white'
                    : 'border-gray-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-gray-600">ขั้นที่ 1 · พักเงินกลาง</span>
                  {activeStep >= 2 && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                </div>
                <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums">
                  100% ({formatThaiCurrency(split.totalAmount)})
                </p>
                <p className="mt-0.5 text-[11px] text-gray-500">ลูกค้าโอนพักไว้ก่อนเริ่มงาน</p>
              </div>

              {/* Step 2 */}
              <div
                className={`rounded-lg border p-3 ${
                  escrow &&
                  ['first_released', 'delivery_submitted', 'customer_approved', 'completed'].includes(
                    escrow.status
                  )
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : activeStep === 2
                    ? 'border-blue-300 bg-white'
                    : 'border-gray-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-blue-900">งวดที่ 1 · อนุมัติงาน</span>
                  {escrow &&
                    [
                      'first_released',
                      'delivery_submitted',
                      'customer_approved',
                      'completed',
                    ].includes(escrow.status) && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    )}
                </div>
                <p className="mt-1 text-sm font-bold text-blue-900 tabular-nums">
                  {ESCROW_FIRST_PERCENT}% ({formatThaiCurrency(split.firstAmount)})
                </p>
                <p className="mt-0.5 text-[11px] text-gray-500">โอนให้ช่างเมื่ออนุมัติเริ่มงาน</p>
              </div>

              {/* Step 3 */}
              <div
                className={`rounded-lg border p-3 ${
                  escrow?.status === 'completed'
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : activeStep === 3
                    ? 'border-blue-300 bg-white'
                    : 'border-gray-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-emerald-800">งวดที่ 2 · ส่งมอบงาน</span>
                  {escrow?.status === 'completed' && (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  )}
                </div>
                <p className="mt-1 text-sm font-bold text-emerald-700 tabular-nums">
                  {ESCROW_SECOND_PERCENT}% ({formatThaiCurrency(split.secondAmount)})
                </p>
                <p className="mt-0.5 text-[11px] text-gray-500">โอนเมื่อส่งมอบเสร็จเรียบร้อย</p>
              </div>
            </div>
          </div>

          {/* Platform Bank / PromptPay Details (shown before deposit is verified) */}
          {(!escrow ||
            escrow.status === 'awaiting_deposit' ||
            escrow.status === 'awaiting_verification') && (
            <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
                <Building2 className="h-4 w-4 text-sky-700" />
                <span>บัญชีกลางสำหรับโอนเงินพัก (PROLINK-TECH)</span>
              </div>
              {hasBankAccount && escrowSettings ? (
                <div className="mt-2.5 grid grid-cols-1 gap-2 text-xs text-slate-800 sm:grid-cols-2">
                  <div>
                    <span className="text-gray-500">ธนาคาร:</span>{' '}
                    <strong className="font-semibold">{escrowSettings.bankName || '-'}</strong>
                  </div>
                  <div>
                    <span className="text-gray-500">ชื่อบัญชี:</span>{' '}
                    <strong className="font-semibold">{escrowSettings.accountName || '-'}</strong>
                  </div>
                  {escrowSettings.accountNumber && (
                    <div className="flex items-center gap-2">
                      <span className="text-gray-500">เลขบัญชี:</span>
                      <strong className="font-bold text-blue-900 tabular-nums">
                        {escrowSettings.accountNumber}
                      </strong>
                      <button
                        type="button"
                        onClick={() => handleCopyText('acct', escrowSettings.accountNumber)}
                        className="inline-flex items-center gap-1 rounded border border-sky-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-sky-800 hover:bg-sky-50"
                      >
                        {copiedKey === 'acct' ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            คัดลอกแล้ว
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            คัดลอก
                          </>
                        )}
                      </button>
                    </div>
                  )}
                  {escrowSettings.promptPayId && (
                    <div className="flex items-center gap-2">
                      <span className="text-gray-500">พร้อมเพย์:</span>
                      <strong className="font-bold text-blue-900 tabular-nums">
                        {escrowSettings.promptPayId}
                      </strong>
                      <button
                        type="button"
                        onClick={() => handleCopyText('pp', escrowSettings.promptPayId || '')}
                        className="inline-flex items-center gap-1 rounded border border-sky-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-sky-800 hover:bg-sky-50"
                      >
                        {copiedKey === 'pp' ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            คัดลอกแล้ว
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            คัดลอก
                          </>
                        )}
                      </button>
                    </div>
                  )}
                  {escrowSettings.note && (
                    <p className="col-span-full mt-1 text-[11px] text-gray-600">
                      หมายเหตุ: {escrowSettings.note}
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-xs text-amber-800">
                  แอดมินยังไม่ได้ตั้งค่าเลขบัญชีกลางสำหรับรับพักเงิน สามารถเปิดรายการพักเงินไว้ก่อนหรือแจ้งแอดมินตั้งค่าได้ที่เมนูจัดการพักเงินในแดชบอร์ดแอดมิน
                </p>
              )}
            </div>
          )}

          {localError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {localError}
            </div>
          )}

          {/* Create Escrow (Customer or Admin when no record yet) */}
          {!escrow && (viewerRole === 'customer' || viewerRole === 'admin') && (
            <div className="space-y-4 rounded-xl border border-gray-200 p-4">
              <h3 className="text-sm font-bold text-slate-900">เปิดรายการพักเงิน 70% / 30%</h3>
              <div>
                <label
                  htmlFor="escrow-total-amount"
                  className="block text-xs font-semibold text-gray-700"
                >
                  ยอดค่าจ้างรวมที่ตกลงกัน (บาท)
                </label>
                <input
                  id="escrow-total-amount"
                  type="number"
                  min={1}
                  step={1}
                  value={totalInput}
                  onChange={(e) => setTotalInput(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm font-semibold text-slate-900 tabular-nums focus:border-sky-600 focus:outline-none"
                  placeholder="ระบุยอดเงินรวม"
                />
                <p className="mt-1 text-[11px] text-gray-500">
                  แบ่งจ่ายอัตโนมัติ: งวดแรก 70% ={' '}
                  <strong className="text-blue-900 tabular-nums">
                    {formatThaiCurrency(split.firstAmount)}
                  </strong>{' '}
                  · งวดสุดท้าย 30% ={' '}
                  <strong className="text-emerald-700 tabular-nums">
                    {formatThaiCurrency(split.secondAmount)}
                  </strong>
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-gray-700">
                    เลขอ้างอิงการโอน (ถ้าโอนแล้ว)
                  </label>
                  <input
                    type="text"
                    value={transferRef}
                    onChange={(e) => setTransferRef(e.target.value)}
                    maxLength={80}
                    placeholder="เช่น 4250123456"
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700">
                    แนบสลิปการโอน (ไม่บังคับตอนนี้)
                  </label>
                  <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-700 hover:border-sky-500 hover:bg-sky-50">
                    <ImagePlus className="h-4 w-4 text-sky-600" />
                    <span>{slipUrl ? 'เปลี่ยนรูปสลิป' : 'เลือกรูปสลิป'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => handleImagePick(e.target.files?.[0], setSlipUrl)}
                    />
                  </label>
                </div>
              </div>

              {isSafeImageUrl(slipUrl) && (
                <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 p-2.5">
                  <img
                    src={slipUrl}
                    alt="ตัวอย่างสลิปการโอน"
                    className="h-16 w-16 cursor-pointer rounded-lg border border-gray-200 object-cover"
                    onClick={() => setPreviewImageUrl(slipUrl)}
                  />
                  <div className="min-w-0 flex-1 text-xs text-gray-600">
                    แนบสลิปเรียบร้อยแล้ว (กดที่รูปเพื่อขยาย)
                  </div>
                  <button
                    type="button"
                    onClick={() => setSlipUrl('')}
                    className="text-xs font-semibold text-red-600 hover:text-red-700"
                  >
                    ลบรูป
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700">
                  หมายเหตุเพิ่มเติม (ถ้ามี)
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={depositNote}
                  onChange={(e) => setDepositNote(e.target.value)}
                  placeholder="เช่น โอนจากบัญชีนาย ก. เวลา 14:30 น."
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={busy || split.totalAmount < 1}
                onClick={() =>
                  runAction(async () => {
                    if (split.totalAmount < 1) {
                      setLocalError('กรุณาระบุยอดเงินมากกว่า 0 บาท');
                      return false;
                    }
                    return onCreateEscrow({
                      job,
                      totalAmount: split.totalAmount,
                      depositSlipUrl: slipUrl || undefined,
                      depositTransferRef: transferRef.trim() || undefined,
                      depositNote: depositNote.trim() || undefined,
                    });
                  })
                }
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Lock className="h-4 w-4" />
                {busy
                  ? 'กำลังบันทึก...'
                  : slipUrl
                  ? 'เปิดระบบพักเงินและส่งสลิปตรวจสอบ'
                  : 'เปิดรายการพักเงิน (โอนทีหลังได้)'}
              </button>
            </div>
          )}

          {/* Customer Upload Slip when awaiting_deposit */}
          {escrow &&
            escrow.status === 'awaiting_deposit' &&
            (viewerRole === 'customer' || viewerRole === 'admin') && (
              <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
                <h3 className="text-sm font-bold text-slate-900">แนบสลิปโอนเงินพักไว้ที่บัญชีกลาง</h3>
                {escrow.resolutionNote && (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                    หมายเหตุจากแอดมิน: {escrow.resolutionNote}
                  </p>
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={transferRef}
                    onChange={(e) => setTransferRef(e.target.value)}
                    maxLength={80}
                    placeholder="เลขอ้างอิงสลิป / เวลาโอน"
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
                  />
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-sky-400 bg-white px-3 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-50">
                    <Upload className="h-4 w-4" />
                    <span>{slipUrl ? 'เปลี่ยนรูปสลิป' : 'อัปโหลดรูปสลิป (จำเป็น)'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => handleImagePick(e.target.files?.[0], setSlipUrl)}
                    />
                  </label>
                </div>
                {isSafeImageUrl(slipUrl) && (
                  <img
                    src={slipUrl}
                    alt="สลิปการโอน"
                    className="h-28 w-auto cursor-pointer rounded-lg border border-gray-200 object-contain bg-white"
                    onClick={() => setPreviewImageUrl(slipUrl)}
                  />
                )}
                <textarea
                  rows={2}
                  maxLength={300}
                  value={depositNote}
                  onChange={(e) => setDepositNote(e.target.value)}
                  placeholder="หมายเหตุเพิ่มเติมถึงแอดมิน (ถ้ามี)"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(async () => {
                      if (!slipUrl) {
                        setLocalError('กรุณาแนบรูปสลิปการโอนเงินก่อนส่งตรวจสอบ');
                        return false;
                      }
                      return onSubmitDeposit({
                        escrow,
                        depositSlipUrl: slipUrl,
                        depositTransferRef: transferRef.trim(),
                        depositNote: depositNote.trim(),
                      });
                    })
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
                >
                  <FileCheck2 className="h-4 w-4" />
                  {busy ? 'กำลังส่ง...' : 'ส่งหลักฐานการโอนให้แอดมินตรวจสอบ'}
                </button>
              </div>
            )}

          {/* Recorded Evidence & Audit Trail */}
          {escrow && (
            <div className="space-y-3 rounded-xl border border-gray-200 p-4 text-xs">
              <h3 className="text-sm font-bold text-slate-900">หลักฐานและประวัติรายการ</h3>

              <div className="space-y-2 text-gray-700">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-gray-500">เปิดรายการเมื่อ</span>
                  <span className="font-medium">{formatThaiDate(escrow.createdAt)}</span>
                </div>

                {escrow.depositSubmittedAt && (
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="text-gray-500">ส่งสลิปโอนเงินเมื่อ</span>
                    <span className="font-medium">
                      {formatThaiDate(escrow.depositSubmittedAt)}
                      {escrow.depositTransferRef ? ` · อ้างอิง ${escrow.depositTransferRef}` : ''}
                    </span>
                  </div>
                )}

                {isSafeImageUrl(escrow.depositSlipUrl) && (
                  <div className="pt-1">
                    <p className="mb-1 text-[11px] font-semibold text-gray-600">
                      สลิปการโอนพักเงิน (คลิกเพื่อขยาย)
                    </p>
                    <img
                      src={escrow.depositSlipUrl}
                      alt="สลิปโอนพักเงิน"
                      className="h-28 w-auto cursor-pointer rounded-lg border border-gray-200 object-contain bg-gray-50"
                      onClick={() => setPreviewImageUrl(escrow.depositSlipUrl || null)}
                    />
                  </div>
                )}

                {escrow.depositNote && (
                  <p className="rounded-lg bg-gray-50 px-3 py-2 text-gray-700">
                    หมายเหตุลูกค้า: {escrow.depositNote}
                  </p>
                )}

                {escrow.depositVerifiedAt && (
                  <div className="flex flex-wrap justify-between gap-2 text-emerald-800">
                    <span>ยืนยันยอดเข้าบัญชีกลางแล้ว</span>
                    <span className="font-semibold">
                      {formatThaiDate(escrow.depositVerifiedAt)}
                    </span>
                  </div>
                )}

                {escrow.firstReleasedAt && (
                  <div className="flex flex-wrap justify-between gap-2 rounded-lg bg-blue-50 px-3 py-2 text-blue-900">
                    <span className="font-semibold">
                      โอนงวดที่ 1 (70% = {formatThaiCurrency(escrow.firstTrancheAmount)}) แล้ว
                    </span>
                    <span className="tabular-nums">
                      {formatThaiDate(escrow.firstReleasedAt)}
                      {escrow.firstReleaseRef ? ` · ${escrow.firstReleaseRef}` : ''}
                    </span>
                  </div>
                )}

                {escrow.deliverySubmittedAt && (
                  <div className="space-y-1.5 rounded-lg bg-amber-50/70 px-3 py-2.5 text-slate-800">
                    <div className="flex flex-wrap justify-between gap-2 font-semibold">
                      <span>ช่างแจ้งส่งมอบงานแล้ว</span>
                      <span>{formatThaiDate(escrow.deliverySubmittedAt)}</span>
                    </div>
                    {escrow.deliveryNote && <p className="text-gray-700">{escrow.deliveryNote}</p>}
                    {isSafeImageUrl(escrow.deliveryProofUrl) && (
                      <img
                        src={escrow.deliveryProofUrl}
                        alt="หลักฐานการส่งมอบงาน"
                        className="mt-1 h-28 w-auto cursor-pointer rounded-lg border border-amber-200 bg-white object-contain"
                        onClick={() => setPreviewImageUrl(escrow.deliveryProofUrl || null)}
                      />
                    )}
                  </div>
                )}

                {escrow.customerApprovedAt && (
                  <div className="flex flex-wrap justify-between gap-2 text-teal-800">
                    <span className="font-semibold">ลูกค้ายืนยันรับมอบงานเสร็จเรียบร้อย</span>
                    <span>{formatThaiDate(escrow.customerApprovedAt)}</span>
                  </div>
                )}

                {escrow.secondReleasedAt && (
                  <div className="flex flex-wrap justify-between gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-emerald-900">
                    <span className="font-semibold">
                      โอนงวดที่ 2 (30% = {formatThaiCurrency(escrow.secondTrancheAmount)}) แล้ว
                    </span>
                    <span className="tabular-nums">
                      {formatThaiDate(escrow.secondReleasedAt)}
                      {escrow.secondReleaseRef ? ` · ${escrow.secondReleaseRef}` : ''}
                    </span>
                  </div>
                )}

                {escrow.disputeReason && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
                    <p className="font-bold">
                      ข้อพิพาท ({escrow.disputeByRole === 'technician' ? 'ช่างแจ้ง' : 'ลูกค้าแจ้ง'}):
                    </p>
                    <p className="mt-0.5">{escrow.disputeReason}</p>
                  </div>
                )}

                {escrow.resolutionNote && escrow.status !== 'awaiting_deposit' && (
                  <p className="rounded-lg bg-gray-100 px-3 py-2 text-gray-800">
                    ผลการดำเนินการจากแอดมิน: {escrow.resolutionNote}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Technician: Submit Delivery Proof */}
          {escrow &&
            escrow.status === 'first_released' &&
            (viewerRole === 'technician' || viewerRole === 'admin') && (
              <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
                <h3 className="text-sm font-bold text-slate-900">
                  ส่งมอบงานเพื่อขอรับงวดที่ 2 (30% = {formatThaiCurrency(escrow.secondTrancheAmount)})
                </h3>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder="สรุปรายละเอียดงานที่ดำเนินการเสร็จเรียบร้อย เช่น ทดสอบสัญญาณครบทุกจุด ส่งมอบงานให้หน้างานแล้ว"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
                />
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-50">
                  <ImagePlus className="h-4 w-4" />
                  <span>{deliveryProofUrl ? 'เปลี่ยนรูปส่งมอบงาน' : 'แนบรูปผลงานที่เสร็จแล้ว (แนะนำ)'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => handleImagePick(e.target.files?.[0], setDeliveryProofUrl)}
                  />
                </label>
                {isSafeImageUrl(deliveryProofUrl) && (
                  <img
                    src={deliveryProofUrl}
                    alt="รูปผลงานที่ส่งมอบ"
                    className="h-24 w-auto cursor-pointer rounded-lg border border-gray-200 bg-white object-contain"
                    onClick={() => setPreviewImageUrl(deliveryProofUrl)}
                  />
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(async () => {
                      if (!deliveryNote.trim()) {
                        setLocalError('กรุณาระบุสรุปรายละเอียดการส่งมอบงาน');
                        return false;
                      }
                      return onSubmitDelivery({
                        escrow,
                        deliveryNote: deliveryNote.trim(),
                        deliveryProofUrl: deliveryProofUrl || undefined,
                      });
                    })
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {busy ? 'กำลังส่ง...' : 'แจ้งส่งมอบงานเสร็จเรียบร้อย'}
                </button>
              </div>
            )}

          {/* Customer: Confirm Completed Delivery (triggers 30% payout queue) */}
          {escrow &&
            escrow.status === 'delivery_submitted' &&
            viewerRole === 'customer' && (
              <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                <h3 className="text-sm font-bold text-emerald-900">
                  ตรวจสอบผลงานและอนุมัติจ่ายงวดที่ 2 (30%)
                </h3>
                <p className="text-xs leading-relaxed text-emerald-800">
                  หากงานเสร็จสมบูรณ์ตามข้อตกลง กดยืนยันด้านล่างเพื่อให้ระบบปล่อยเงินพักส่วนที่เหลือ{' '}
                  <strong className="tabular-nums">
                    {formatThaiCurrency(escrow.secondTrancheAmount)}
                  </strong>{' '}
                  ให้แก่ช่างครับ
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction(() => onConfirmDelivery(escrow))}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {busy
                    ? 'กำลังยืนยัน...'
                    : `ยืนยันรับมอบงานเสร็จเรียบร้อย (ปล่อย 30% = ${formatThaiCurrency(
                        escrow.secondTrancheAmount
                      )})`}
                </button>
              </div>
            )}

          {/* Admin Controls */}
          {escrow && viewerRole === 'admin' && escrow.status !== 'completed' && escrow.status !== 'refunded' && (
            <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/50 p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-blue-900">
                <Banknote className="h-4 w-4" />
                <span>การดำเนินการโดยแอดมิน (Escrow Desk)</span>
              </div>

              {escrow.status === 'awaiting_verification' && (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="หมายเหตุ (จำเป็นกรณีตีกลับสลิป)"
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs focus:border-sky-600 focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(() => onVerifyDeposit(escrow, true, adminNote.trim()))
                      }
                      className="flex-1 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      ยืนยันได้รับเงินพักครบ 100%
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(async () => {
                          if (!adminNote.trim()) {
                            setLocalError('กรุณาระบุเหตุผลในการตีกลับสลิป');
                            return false;
                          }
                          return onVerifyDeposit(escrow, false, adminNote.trim());
                        })
                      }
                      className="rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                    >
                      ตีกลับสลิป
                    </button>
                  </div>
                </div>
              )}

              {escrow.status === 'funded' && (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={adminRef}
                    onChange={(e) => setAdminRef(e.target.value)}
                    placeholder="เลขอ้างอิงการโอนงวดที่ 1 (70%) ให้ช่าง"
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs focus:border-sky-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(() => onReleaseFirstTranche(escrow, adminRef.trim()))
                    }
                    className="w-full rounded-lg bg-blue-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    อนุมัติงานและโอนงวดที่ 1 (70% = {formatThaiCurrency(escrow.firstTrancheAmount)})
                  </button>
                </div>
              )}

              {(escrow.status === 'delivery_submitted' ||
                escrow.status === 'customer_approved') && (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={adminRef}
                    onChange={(e) => setAdminRef(e.target.value)}
                    placeholder="เลขอ้างอิงการโอนงวดที่ 2 (30%) ให้ช่าง"
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs focus:border-sky-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(() => onReleaseSecondTranche(escrow, adminRef.trim()))
                    }
                    className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    โอนงวดที่ 2 (30% = {formatThaiCurrency(escrow.secondTrancheAmount)}) และปิดงาน
                  </button>
                </div>
              )}

              {escrow.status === 'disputed' && (
                <div className="space-y-2.5">
                  <textarea
                    rows={2}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="สรุปผลการพิจารณาไกล่เกลี่ยข้อพิพาท"
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs focus:border-sky-600 focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(async () => {
                          if (!adminNote.trim()) {
                            setLocalError('กรุณาระบุสรุปผลการตัดสิน');
                            return false;
                          }
                          return onResolveDispute(escrow, 'completed', adminNote.trim());
                        })
                      }
                      className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      ปล่อยเงินส่วนที่เหลือให้ช่าง (ปิดงาน)
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(async () => {
                          if (!adminNote.trim()) {
                            setLocalError('กรุณาระบุสรุปผลการตัดสิน');
                            return false;
                          }
                          return onResolveDispute(escrow, 'refunded', adminNote.trim());
                        })
                      }
                      className="flex-1 rounded-lg border border-red-300 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                    >
                      ยกเลิกและคืนเงินลูกค้า
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Dispute trigger for Customer / Technician */}
          {escrow &&
            (viewerRole === 'customer' || viewerRole === 'technician') &&
            ['funded', 'first_released', 'delivery_submitted'].includes(escrow.status) && (
              <div className="pt-1">
                {!disputeOpen ? (
                  <button
                    type="button"
                    onClick={() => setDisputeOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:text-red-700"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    พบปัญหาในการทำงาน/การส่งมอบ? แจ้งข้อพิพาทให้แอดมินระงับการปล่อยเงิน
                  </button>
                ) : (
                  <div className="space-y-2.5 rounded-xl border border-red-200 bg-red-50/70 p-4">
                    <p className="text-xs font-bold text-red-800">
                      แจ้งข้อพิพาทและระงับการปล่อยเงินชั่วคราว
                    </p>
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={disputeReason}
                      onChange={(e) => setDisputeReason(e.target.value)}
                      placeholder="อธิบายปัญหาที่พบเพื่อให้แอดมินช่วยประสานงานตรวจสอบ..."
                      className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-xs focus:border-red-500 focus:outline-none"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDisputeOpen(false);
                          setDisputeReason('');
                        }}
                        className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(async () => {
                            if (!disputeReason.trim()) {
                              setLocalError('กรุณาระบุสาเหตุข้อพิพาท');
                              return false;
                            }
                            return onOpenDispute(
                              escrow,
                              viewerRole,
                              disputeReason.trim()
                            );
                          })
                        }
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                      >
                        ยืนยันแจ้งข้อพิพาท
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* Read-only message for technician when escrow doesn't exist yet */}
          {!escrow && viewerRole === 'technician' && (
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs text-gray-600">
              ลูกค้ารายนี้ยังไม่ได้เปิดรายการพักเงินกลางสำหรับงานนี้ เมื่อลูกค้าโอนเงินพักไว้ที่บัญชีกลางแล้ว สถานะและการจ่ายงวด 70% / 30% จะแสดงที่นี่โดยอัตโนมัติครับ
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-5 py-3 sm:px-6">
          <p className="inline-flex items-center gap-1 text-[11px] text-gray-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            ยอดเงินพักเก็บและตรวจสอบผ่านบัญชีกลางเท่านั้น
          </p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-300 bg-white px-4 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-100"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>

      {/* Fullscreen Image Preview */}
      {previewImageUrl && isSafeImageUrl(previewImageUrl) && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setPreviewImageUrl(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewImageUrl(null)}
            aria-label="ปิดรูปภาพ"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={previewImageUrl}
            alt="หลักฐานขยายใหญ่"
            className="max-h-[90vh] max-w-[92vw] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
