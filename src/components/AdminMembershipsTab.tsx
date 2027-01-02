import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Crown,
  ExternalLink,
  FileText,
  Loader2,
  QrCode,
  Star,
  X,
  XCircle,
} from 'lucide-react';
import {
  MembershipOrder,
  MembershipOrderStatus,
  PlatformPaymentSettings,
} from '../types';
import { MEMBERSHIP_ORDER_STATUS_META } from '../utils/membership';
import { isSafeStorageUrl } from '../utils/milestones';
import { formatThaiCurrency, formatThaiDate } from '../utils/storage';

type OrderFilter = 'pending' | 'approved' | 'rejected' | 'all';

interface AdminMembershipsTabProps {
  orders: MembershipOrder[];
  platformPayment: PlatformPaymentSettings | null;
  onSavePlatformPayment: (settings: Omit<PlatformPaymentSettings, 'updatedAt'>) => Promise<boolean>;
  onApproveOrder: (order: MembershipOrder) => Promise<boolean>;
  onRejectOrder: (order: MembershipOrder, reason: string) => Promise<boolean>;
}

export function AdminMembershipsTab({
  orders,
  platformPayment,
  onSavePlatformPayment,
  onApproveOrder,
  onRejectOrder,
}: AdminMembershipsTabProps) {
  const [filter, setFilter] = useState<OrderFilter>('pending');
  const [reviewingOrder, setReviewingOrder] = useState<MembershipOrder | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Platform PromptPay settings form
  const [promptPayId, setPromptPayId] = useState(platformPayment?.promptPayId || '');
  const [accountName, setAccountName] = useState(platformPayment?.accountName || '');
  const [bankName, setBankName] = useState(platformPayment?.bankName || '');
  const [bankAccountNumber, setBankAccountNumber] = useState(
    platformPayment?.bankAccountNumber || ''
  );
  const [paymentNote, setPaymentNote] = useState(platformPayment?.note || '');
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const counts = useMemo(() => {
    const map: Record<MembershipOrderStatus, number> = {
      pending: 0,
      approved: 0,
      rejected: 0,
    };
    orders.forEach((o) => {
      map[o.status] += 1;
    });
    return { ...map, all: orders.length };
  }, [orders]);

  const filtered = useMemo(() => {
    if (filter === 'all') return orders;
    return orders.filter((o) => o.status === filter);
  }, [orders, filter]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    try {
      await onSavePlatformPayment({
        promptPayId: promptPayId.trim(),
        accountName: accountName.trim(),
        bankName: bankName.trim(),
        bankAccountNumber: bankAccountNumber.trim(),
        note: paymentNote.trim(),
      });
    } finally {
      setIsSavingSettings(false);
    }
  };

  return (
    <div className="mt-6 space-y-6 pb-24 md:pb-0">
      {/* Platform PromptPay settings */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex items-center gap-2">
          <QrCode className="h-5 w-5 text-blue-900" />
          <h2 className="text-base font-bold text-slate-900">
            ตั้งค่า PromptPay QR รับค่าสมาชิกแพลตฟอร์ม
          </h2>
        </div>
        <p className="mt-1 text-xs text-gray-500">
          ระบบจะสร้าง QR Code PromptPay อัตโนมัติตามราคาแพ็กเกจ (Level 2–5) ให้ช่างสแกนโอนในหน้าอัปเกรด
        </p>

        <form onSubmit={handleSaveSettings} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-[11px] font-semibold text-gray-700">
              หมายเลข PromptPay (10 หรือ 13 หลัก)
            </label>
            <input
              type="text"
              value={promptPayId}
              onChange={(e) => setPromptPayId(e.target.value)}
              placeholder="เช่น 0812345678"
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-xs tabular-nums focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-700">ชื่อบัญชี</label>
            <input
              type="text"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="เช่น บจก. โปรลิงก์เทค"
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-700">
              ธนาคาร (สำรอง)
            </label>
            <input
              type="text"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="เช่น กสิกรไทย"
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-700">
              เลขบัญชีธนาคาร (สำรอง)
            </label>
            <input
              type="text"
              value={bankAccountNumber}
              onChange={(e) => setBankAccountNumber(e.target.value)}
              placeholder="เช่น 123-4-56789-0"
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-xs tabular-nums focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <input
              type="text"
              value={paymentNote}
              onChange={(e) => setPaymentNote(e.target.value)}
              placeholder="หมายเหตุเพิ่มเติมใต้ QR Code (ไม่บังคับ)"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div>
            <button
              type="submit"
              disabled={isSavingSettings}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {isSavingSettings && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              บันทึก PromptPay แพลตฟอร์ม
            </button>
          </div>
        </form>
      </section>

      {/* Upgrade Orders Table */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-gray-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Crown className="h-5 w-5 text-amber-500" />
              ตรวจสลิปอัปเกรด Level ({orders.length})
            </h2>
            <p className="text-xs text-gray-500">
              เมื่อกดอนุมัติ ระบบจะปรับ Level ช่างให้อัตโนมัติ (Level 4–5 ได้ป้ายแนะนำ Featured ด้วย)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-gray-100 p-1">
            {(
              [
                { id: 'pending', label: `รอตรวจ (${counts.pending})` },
                { id: 'approved', label: `อนุมัติแล้ว (${counts.approved})` },
                { id: 'rejected', label: `ตีกลับ (${counts.rejected})` },
                { id: 'all', label: `ทั้งหมด (${counts.all})` },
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
                <th className="px-5 py-3">โปรไฟล์ช่าง</th>
                <th className="px-4 py-3">แพ็กเกจ / รอบบิล</th>
                <th className="px-4 py-3">ยอดชำระ</th>
                <th className="px-4 py-3">สถานะ</th>
                <th className="px-5 py-3 text-right">การตรวจสอบ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-gray-500">
                    ไม่มีรายการแจ้งโอนอัปเกรด Level ในหมวดที่เลือก
                  </td>
                </tr>
              ) : (
                filtered.map((order) => {
                  const meta = MEMBERSHIP_ORDER_STATUS_META[order.status];
                  return (
                    <tr key={order.id} className="hover:bg-gray-50/60">
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-slate-900">{order.techName}</p>
                        <p className="mt-0.5 text-[11px] text-gray-500">
                          ส่งเมื่อ {formatThaiDate(order.submittedAt)}
                        </p>
                        {typeof order.avgRatingAtSubmission === 'number' &&
                          (order.reviewCountAtSubmission || 0) > 0 && (
                            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-amber-700 tabular-nums">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              {order.avgRatingAtSubmission.toFixed(1)} (
                              {order.reviewCountAtSubmission} รีวิว)
                            </p>
                          )}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-bold text-blue-900">
                          Lv.{order.currentLevel} → Lv.{order.targetLevel}
                        </p>
                        <p className="text-gray-600">
                          {order.billingCycle === 'yearly' ? 'รายปี' : 'รายเดือน'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-sm font-bold text-slate-900 tabular-nums">
                        {formatThaiCurrency(order.amount)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          {order.status === 'pending' && <Clock className="h-3 w-3" />}
                          {order.status === 'approved' && <CheckCircle2 className="h-3 w-3" />}
                          {order.status === 'rejected' && <XCircle className="h-3 w-3" />}
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setReviewingOrder(order);
                            setRejectReason(order.rejectionReason || '');
                          }}
                          className="rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                        >
                          ดูสลิป / อนุมัติ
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

      {/* Review Order Modal */}
      {reviewingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-gray-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  ตรวจสอบสลิปอัปเกรด Level {reviewingOrder.targetLevel}
                </h3>
                <p className="text-xs text-gray-500">{reviewingOrder.techName}</p>
              </div>
              <button
                type="button"
                onClick={() => setReviewingOrder(null)}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3.5">
                <div>
                  <p className="text-gray-500">การปรับระดับ</p>
                  <p className="mt-0.5 font-bold text-blue-900">
                    Level {reviewingOrder.currentLevel} → Level {reviewingOrder.targetLevel}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">ยอดที่ต้องตรวจสอบ</p>
                  <p className="mt-0.5 text-sm font-extrabold text-slate-900 tabular-nums">
                    {formatThaiCurrency(reviewingOrder.amount)} (
                    {reviewingOrder.billingCycle === 'yearly' ? 'รายปี' : 'รายเดือน'})
                  </p>
                </div>
                {reviewingOrder.transferRef && (
                  <div className="col-span-2">
                    <p className="text-gray-500">เลขที่อ้างอิง / เวลาโอน</p>
                    <p className="mt-0.5 font-semibold text-slate-900">
                      {reviewingOrder.transferRef}
                    </p>
                  </div>
                )}
                {reviewingOrder.note && (
                  <div className="col-span-2">
                    <p className="text-gray-500">หมายเหตุ</p>
                    <p className="mt-0.5 text-slate-800">{reviewingOrder.note}</p>
                  </div>
                )}
              </div>

              {/* Slip viewer */}
              {isSafeStorageUrl(reviewingOrder.slip.url) && (
                <div>
                  <p className="mb-1.5 font-semibold text-slate-800">หลักฐานสลิปโอนเงิน</p>
                  {reviewingOrder.slip.contentType === 'application/pdf' ? (
                    <a
                      href={reviewingOrder.slip.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 font-semibold text-blue-900 hover:bg-blue-50"
                    >
                      <FileText className="h-4 w-4 text-red-600" />
                      <span>เปิดไฟล์ PDF: {reviewingOrder.slip.name}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setLightboxUrl(reviewingOrder.slip.url)}
                      className="block w-full overflow-hidden rounded-xl border border-gray-200 bg-gray-100"
                    >
                      <img
                        src={reviewingOrder.slip.url}
                        alt="สลิปโอนค่าอัปเกรด Level"
                        className="max-h-72 w-full object-contain"
                      />
                    </button>
                  )}
                </div>
              )}

              {reviewingOrder.status === 'pending' && (
                <>
                  <div>
                    <label className="block font-semibold text-gray-700">
                      เหตุผลกรณีไม่อนุมัติ / ขอให้ส่งสลิปใหม่
                    </label>
                    <textarea
                      rows={2}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="เช่น ยอดโอนไม่ตรง / รูปสลิปไม่ชัด..."
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:border-red-500 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={busyId === reviewingOrder.id}
                      onClick={async () => {
                        setBusyId(reviewingOrder.id);
                        try {
                          const ok = await onApproveOrder(reviewingOrder);
                          if (ok) setReviewingOrder(null);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {busyId === reviewingOrder.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      อนุมัติ & ปรับเป็น Level {reviewingOrder.targetLevel}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === reviewingOrder.id || !rejectReason.trim()}
                      onClick={async () => {
                        setBusyId(reviewingOrder.id);
                        try {
                          const ok = await onRejectOrder(reviewingOrder, rejectReason.trim());
                          if (ok) setReviewingOrder(null);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" />
                      ตีกลับ
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox */}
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
            alt="ขยายสลิปโอนเงิน"
            className="max-h-[85vh] w-auto rounded-lg object-contain"
          />
        </div>
      )}
    </div>
  );
}
