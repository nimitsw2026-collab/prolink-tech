import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Loader2,
  Lock,
  QrCode,
  ShieldCheck,
  Star,
  Upload,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { normalizeTechnicianLevel } from '../data/levels';
import {
  MembershipBillingCycle,
  MembershipOrder,
  MilestoneFileRef,
  PlatformPaymentSettings,
  TechnicianLevel,
  TechnicianProfile,
} from '../types';
import {
  MEMBERSHIP_ORDER_STATUS_META,
  MEMBERSHIP_PLANS,
  buildPromptPayPayload,
  getPlanByLevel,
  getPlanPrice,
  uploadMembershipSlip,
} from '../utils/membership';
import { formatThaiCurrency, formatThaiDate } from '../utils/storage';

interface LevelUpgradePanelProps {
  profile: TechnicianProfile;
  currentUserUid: string;
  avgRating: number | null;
  reviewCount: number;
  platformPayment: PlatformPaymentSettings | null;
  orders: MembershipOrder[];
  onSubmitOrder: (payload: {
    techId: string;
    techName: string;
    ownerUid: string;
    currentLevel: TechnicianLevel;
    targetLevel: TechnicianLevel;
    billingCycle: MembershipBillingCycle;
    amount: number;
    slip: MilestoneFileRef;
    transferRef?: string;
    note?: string;
    avgRatingAtSubmission?: number;
    reviewCountAtSubmission?: number;
  }) => Promise<boolean>;
  onNotify?: (text: string, tone?: 'success' | 'info' | 'warning') => void;
}

export function LevelUpgradePanel({
  profile,
  currentUserUid,
  avgRating,
  reviewCount,
  platformPayment,
  orders,
  onSubmitOrder,
  onNotify,
}: LevelUpgradePanelProps) {
  const currentLevel = normalizeTechnicianLevel(profile.level);
  const [billingCycle, setBillingCycle] = useState<MembershipBillingCycle>('monthly');
  const [selectedLevel, setSelectedLevel] = useState<TechnicianLevel | null>(() =>
    currentLevel < 5 ? ((currentLevel + 1) as TechnicianLevel) : null
  );
  const [transferRef, setTransferRef] = useState('');
  const [note, setNote] = useState('');
  const [slipFile, setSlipFile] = useState<MilestoneFileRef | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const myOrders = useMemo(
    () => orders.filter((o) => o.techId === profile.id),
    [orders, profile.id]
  );

  const selectedPlan = selectedLevel ? getPlanByLevel(selectedLevel) : null;
  const selectedAmount = selectedPlan ? getPlanPrice(selectedPlan, billingCycle) : 0;

  const promptPayPayload = useMemo(() => {
    if (!platformPayment?.promptPayId || selectedAmount <= 0) return null;
    return buildPromptPayPayload(platformPayment.promptPayId, selectedAmount);
  }, [platformPayment?.promptPayId, selectedAmount]);

  const isEligibleForPlan = (level: TechnicianLevel): { ok: boolean; reason?: string } => {
    if (level <= currentLevel) {
      return { ok: false, reason: 'ระดับปัจจุบันหรือต่ำกว่า' };
    }
    const plan = getPlanByLevel(level);
    if (plan.minAvgRating) {
      if (reviewCount === 0 || avgRating === null) {
        return { ok: false, reason: `ต้องมีรีวิวเฉลี่ย >= ${plan.minAvgRating.toFixed(1)} ดาว` };
      }
      if (avgRating < plan.minAvgRating) {
        return {
          ok: false,
          reason: `รีวิวปัจจุบัน ${avgRating.toFixed(1)} (ต้อง >= ${plan.minAvgRating.toFixed(1)})`,
        };
      }
    }
    return { ok: true };
  };

  const handleCopyPromptPay = async () => {
    if (!platformPayment?.promptPayId) return;
    try {
      await navigator.clipboard.writeText(platformPayment.promptPayId);
      onNotify?.('คัดลอกหมายเลข PromptPay แล้ว');
    } catch {
      onNotify?.('ไม่สามารถคัดลอกได้ กรุณาคัดลอกด้วยตนเอง', 'info');
    }
  };

  const handleUploadSlip = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg('');
    setIsUploading(true);
    try {
      const uploaded = await uploadMembershipSlip(file, currentUserUid, profile.id);
      setSlipFile(uploaded);
      onNotify?.('อัปโหลดสลิปเรียบร้อยแล้ว');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดสลิปได้';
      setErrorMsg(msg);
      onNotify?.(msg, 'warning');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedPlan || !selectedLevel) return;
    const eligibility = isEligibleForPlan(selectedLevel);
    if (!eligibility.ok) {
      setErrorMsg(eligibility.reason || 'ยังไม่ผ่านเงื่อนไขการอัปเกรดระดับนี้');
      return;
    }
    if (!slipFile) {
      setErrorMsg('กรุณาอัปโหลดสลิปการโอนเงินก่อนส่งคำขออัปเกรด');
      return;
    }
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const ok = await onSubmitOrder({
        techId: profile.id,
        techName: profile.name,
        ownerUid: profile.ownerUid || currentUserUid,
        currentLevel,
        targetLevel: selectedLevel,
        billingCycle,
        amount: selectedAmount,
        slip: slipFile,
        transferRef: transferRef.trim() || undefined,
        note: note.trim() || undefined,
        avgRatingAtSubmission: avgRating ?? undefined,
        reviewCountAtSubmission: reviewCount,
      });
      if (ok) {
        setSlipFile(null);
        setTransferRef('');
        setNote('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mt-6 space-y-6 pb-24 md:pb-0">
      {/* Header & quota rule banner */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-amber-500" />
              <h2 className="text-lg font-bold text-slate-900">
                แพ็กเกจสมาชิกและอัปเกรด Level 5 ระดับ
              </h2>
            </div>
            <p className="mt-1 text-xs text-gray-600 sm:text-sm">
              โปรไฟล์: <strong className="text-slate-900">{profile.name}</strong> · ระดับปัจจุบัน:{' '}
              <strong className="text-blue-900">Level {currentLevel}</strong>
              {avgRating !== null && reviewCount > 0 && (
                <span className="ml-2 inline-flex items-center gap-1 text-amber-700 tabular-nums">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {avgRating.toFixed(1)} ({reviewCount} รีวิว)
                </span>
              )}
            </p>
          </div>

          {/* Billing toggle */}
          <div className="inline-flex shrink-0 items-center rounded-xl border border-gray-200 bg-gray-100 p-1">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                billingCycle === 'monthly'
                  ? 'bg-white text-blue-900 shadow-xs'
                  : 'text-gray-600 hover:text-slate-900'
              }`}
            >
              รายเดือน
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('yearly')}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                billingCycle === 'yearly'
                  ? 'bg-white text-blue-900 shadow-xs'
                  : 'text-gray-600 hover:text-slate-900'
              }`}
            >
              รายปี <span className="text-emerald-700">· ประหยัด 2 เดือน</span>
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-950">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
          <p>
            <strong>กฎโควตาพื้นที่:</strong> ไม่ว่าจะอัปเกรด Level ไหน{' '}
            <strong>จะกินโควตาหลัก (3 คน/อำเภอ, 5 คน/เขต) เพียง 1 สายงานหลักเท่านั้น</strong>{' '}
            สายงานเพิ่มเติมจะแสดงเป็นทักษะเสริมโดยไม่เบียดที่นั่งช่างสายอื่น
          </p>
        </div>
      </div>

      {/* 5-Tier Pricing Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {MEMBERSHIP_PLANS.map((plan) => {
          const isCurrent = plan.level === currentLevel;
          const isSelected = selectedLevel === plan.level;
          const price = getPlanPrice(plan, billingCycle);
          const eligibility = isEligibleForPlan(plan.level);
          const canSelect = plan.level > currentLevel && eligibility.ok;

          return (
            <div
              key={plan.level}
              className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                isSelected
                  ? 'border-blue-900 bg-blue-50/40 ring-2 ring-blue-900/15'
                  : isCurrent
                  ? 'border-emerald-300 bg-emerald-50/40'
                  : 'border-gray-200 bg-white'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-wide text-blue-900">
                    Level {plan.level}
                  </span>
                  {isCurrent && (
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                      ปัจจุบัน
                    </span>
                  )}
                  {!isCurrent && plan.recommendedFor && (
                    <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">
                      นิติบุคคล
                    </span>
                  )}
                  {!isCurrent && plan.level === 4 && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                      แนะนำ
                    </span>
                  )}
                </div>

                <h3 className="mt-1.5 text-sm font-bold text-slate-900">{plan.title}</h3>
                <p className="mt-0.5 text-[11px] text-gray-500">{plan.subtitle}</p>

                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                    {price === 0 ? 'ฟรี' : formatThaiCurrency(price)}
                  </span>
                  {price > 0 && (
                    <span className="text-xs text-gray-500">
                      /{billingCycle === 'yearly' ? 'ปี' : 'เดือน'}
                    </span>
                  )}
                </div>
                {price > 0 && (
                  <p className="mt-0.5 text-[11px] text-gray-500 tabular-nums">
                    {billingCycle === 'yearly'
                      ? `ปกติ ${formatThaiCurrency(plan.monthlyPrice)}/เดือน`
                      : `หรือ ${formatThaiCurrency(plan.yearlyPrice)}/ปี`}
                  </p>
                )}

                <div className="mt-3 rounded-lg bg-gray-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800">
                  {plan.extraTradesLabel}
                </div>

                <ul className="mt-3 space-y-1.5 text-xs text-gray-700">
                  {plan.highlights.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-4 pt-3">
                {isCurrent ? (
                  <div className="rounded-lg border border-emerald-200 bg-white px-3 py-2 text-center text-xs font-semibold text-emerald-800">
                    ระดับที่ใช้งานอยู่
                  </div>
                ) : plan.level < currentLevel ? (
                  <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-center text-xs font-medium text-gray-500">
                    ต่ำกว่าระดับปัจจุบัน
                  </div>
                ) : canSelect ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLevel(plan.level);
                      setErrorMsg('');
                    }}
                    className={`w-full rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'bg-blue-900 text-white'
                        : 'border border-blue-900 bg-white text-blue-900 hover:bg-blue-50'
                    }`}
                  >
                    {isSelected ? 'เลือกแพ็กเกจนี้แล้ว' : `เลือกอัปเกรด Lv.${plan.level}`}
                  </button>
                ) : (
                  <div className="flex items-center justify-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-2 text-center text-[11px] font-semibold text-amber-800">
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    <span>{eligibility.reason}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* PromptPay QR & Slip Upload Checkout */}
      {selectedPlan && selectedLevel && selectedLevel > currentLevel && (
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                ชำระเงินเพื่ออัปเกรดเป็น {selectedPlan.title}
              </h3>
              <p className="text-xs text-gray-500">
                รอบบิล: {billingCycle === 'yearly' ? 'รายปี' : 'รายเดือน'} · สแกน PromptPay QR
                ของแพลตฟอร์มและอัปโหลดสลิปเพื่อให้แอดมินตรวจสอบ
              </p>
            </div>
            <p className="text-xl font-extrabold text-blue-900 tabular-nums">
              {formatThaiCurrency(selectedAmount)}
            </p>
          </div>

          {errorMsg && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
              {errorMsg}
            </div>
          )}

          <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* PromptPay QR Box */}
            <div className="flex flex-col items-center justify-center rounded-xl border border-sky-200 bg-sky-50/40 p-5 text-center">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-900">
                <QrCode className="h-4 w-4" />
                PromptPay QR ของแพลตฟอร์ม
              </div>

              {promptPayPayload ? (
                <div className="mt-3 rounded-xl border border-gray-200 bg-white p-3 shadow-xs">
                  <QRCodeSVG value={promptPayPayload} size={168} level="M" includeMargin />
                </div>
              ) : (
                <div className="mt-3 flex h-44 w-44 flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white p-4 text-xs text-gray-500">
                  <QrCode className="mb-2 h-8 w-8 text-gray-400" />
                  แอดมินยังไม่ได้ตั้งค่าหมายเลข PromptPay ของแพลตฟอร์ม
                </div>
              )}

              {platformPayment && (
                <div className="mt-3 space-y-1 text-xs text-slate-700">
                  {platformPayment.accountName && (
                    <p>
                      ชื่อบัญชี: <strong>{platformPayment.accountName}</strong>
                    </p>
                  )}
                  {platformPayment.promptPayId && (
                    <p className="flex items-center justify-center gap-1.5 tabular-nums">
                      PromptPay: <strong>{platformPayment.promptPayId}</strong>
                      <button
                        type="button"
                        onClick={handleCopyPromptPay}
                        className="rounded border border-sky-300 bg-white p-1 text-sky-800 hover:bg-sky-50"
                        title="คัดลอก"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    </p>
                  )}
                  {platformPayment.bankName && platformPayment.bankAccountNumber && (
                    <p className="tabular-nums text-gray-600">
                      {platformPayment.bankName}: {platformPayment.bankAccountNumber}
                    </p>
                  )}
                  {platformPayment.note && (
                    <p className="text-[11px] text-gray-500">{platformPayment.note}</p>
                  )}
                </div>
              )}
            </div>

            {/* Slip Upload Form */}
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-gray-700">
                  อัปโหลดสลิปโอนเงิน <span className="text-red-500">*</span>
                </label>
                <label className="mt-1.5 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-4 text-xs font-semibold text-blue-900 transition-colors hover:border-sky-500 hover:bg-sky-50">
                  {isUploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {slipFile ? `อัปโหลดแล้ว: ${slipFile.name}` : 'เลือกรูปสลิป หรือ PDF (ไม่เกิน 5 MB)'}
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    className="hidden"
                    disabled={isUploading}
                    onChange={(e) => {
                      void handleUploadSlip(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
                {slipFile && slipFile.contentType.startsWith('image/') && (
                  <img
                    src={slipFile.url}
                    alt="ตัวอย่างสลิป"
                    className="mt-2 h-28 w-auto rounded-lg border border-gray-200 object-contain"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700">
                  เลขที่อ้างอิง / เวลาโอน (ไม่บังคับ)
                </label>
                <input
                  type="text"
                  value={transferRef}
                  onChange={(e) => setTransferRef(e.target.value)}
                  placeholder="เช่น 14:25 น. / REF 123456"
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700">
                  หมายเหตุถึงแอดมิน (ไม่บังคับ)
                </label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="เช่น ชำระจากบัญชีบริษัท / ต้องการออกใบเสร็จ"
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:border-sky-600 focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={isSubmitting || isUploading || !slipFile}
                onClick={handleSubmit}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                ส่งสลิปแจ้งโอนเพื่ออัปเกรดเป็น Level {selectedLevel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order History */}
      {myOrders.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
          <div className="border-b border-gray-200 px-5 py-3.5">
            <h3 className="text-sm font-bold text-slate-900">ประวัติคำขออัปเกรด Level</h3>
          </div>
          <div className="divide-y divide-gray-100">
            {myOrders.map((order) => {
              const meta = MEMBERSHIP_ORDER_STATUS_META[order.status];
              return (
                <div
                  key={order.id}
                  className="flex flex-col justify-between gap-2 px-5 py-3.5 text-xs sm:flex-row sm:items-center"
                >
                  <div className="space-y-0.5">
                    <p className="font-bold text-slate-900">
                      Level {order.currentLevel} → Level {order.targetLevel} (
                      {order.billingCycle === 'yearly' ? 'รายปี' : 'รายเดือน'}) ·{' '}
                      <span className="tabular-nums text-blue-900">
                        {formatThaiCurrency(order.amount)}
                      </span>
                    </p>
                    <p className="text-gray-500">
                      ส่งเมื่อ {formatThaiDate(order.submittedAt)}
                      {order.transferRef ? ` · อ้างอิง: ${order.transferRef}` : ''}
                    </p>
                    {order.status === 'rejected' && order.rejectionReason && (
                      <p className="flex items-center gap-1 font-medium text-red-700">
                        <XCircle className="h-3.5 w-3.5 shrink-0" />
                        เหตุผล: {order.rejectionReason}
                      </p>
                    )}
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 self-start rounded border px-2.5 py-1 text-[11px] font-bold sm:self-auto ${meta.badgeClass}`}
                  >
                    {order.status === 'pending' && <Clock className="h-3 w-3" />}
                    {order.status === 'approved' && <CheckCircle2 className="h-3 w-3" />}
                    {order.status === 'rejected' && <XCircle className="h-3 w-3" />}
                    {meta.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
