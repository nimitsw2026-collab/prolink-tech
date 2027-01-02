import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Save,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { EscrowPayment, EscrowSettings, JobPost } from '../types';
import {
  ESCROW_STATUS_META,
  getEscrowHeldAmount,
  getEscrowReleasedAmount,
} from '../utils/escrow';
import { formatThaiCurrency, formatThaiDate } from '../utils/storage';

type EscrowFilter = 'all' | 'action' | 'active' | 'done' | 'disputed';

interface AdminEscrowSectionProps {
  escrowPayments: EscrowPayment[];
  escrowSettings: EscrowSettings | null;
  jobs: JobPost[];
  onSaveSettings: (settings: Omit<EscrowSettings, 'updatedAt'>) => Promise<boolean>;
  onOpenEscrow: (job: JobPost) => void;
}

export function AdminEscrowSection({
  escrowPayments,
  escrowSettings,
  jobs,
  onSaveSettings,
  onOpenEscrow,
}: AdminEscrowSectionProps) {
  const [filter, setFilter] = useState<EscrowFilter>('all');
  const [showSettings, setShowSettings] = useState(
    !escrowSettings?.accountNumber && !escrowSettings?.promptPayId
  );
  const [bankName, setBankName] = useState(escrowSettings?.bankName || '');
  const [accountName, setAccountName] = useState(escrowSettings?.accountName || '');
  const [accountNumber, setAccountNumber] = useState(escrowSettings?.accountNumber || '');
  const [promptPayId, setPromptPayId] = useState(escrowSettings?.promptPayId || '');
  const [note, setNote] = useState(escrowSettings?.note || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!escrowSettings) return;
    setBankName(escrowSettings.bankName || '');
    setAccountName(escrowSettings.accountName || '');
    setAccountNumber(escrowSettings.accountNumber || '');
    setPromptPayId(escrowSettings.promptPayId || '');
    setNote(escrowSettings.note || '');
  }, [escrowSettings]);

  const metrics = useMemo(() => {
    let heldTotal = 0;
    let releasedTotal = 0;
    let actionCount = 0;
    let disputeCount = 0;

    escrowPayments.forEach((item) => {
      heldTotal += getEscrowHeldAmount(item);
      releasedTotal += getEscrowReleasedAmount(item);
      if (
        ['awaiting_verification', 'funded', 'delivery_submitted', 'customer_approved'].includes(
          item.status
        )
      ) {
        actionCount += 1;
      }
      if (item.status === 'disputed') {
        disputeCount += 1;
      }
    });

    return { heldTotal, releasedTotal, actionCount, disputeCount };
  }, [escrowPayments]);

  const filteredEscrows = useMemo(() => {
    return escrowPayments.filter((item) => {
      switch (filter) {
        case 'action':
          return [
            'awaiting_verification',
            'funded',
            'delivery_submitted',
            'customer_approved',
          ].includes(item.status);
        case 'active':
          return ['awaiting_deposit', 'first_released'].includes(item.status);
        case 'done':
          return ['completed', 'refunded'].includes(item.status);
        case 'disputed':
          return item.status === 'disputed';
        default:
          return true;
      }
    });
  }, [escrowPayments, filter]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const ok = await onSaveSettings({
        bankName: bankName.trim(),
        accountName: accountName.trim(),
        accountNumber: accountNumber.trim(),
        promptPayId: promptPayId.trim(),
        note: note.trim(),
      });
      if (ok) {
        setShowSettings(false);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mt-8 overflow-hidden rounded-xl border border-gray-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-gray-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#1E3A8A]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              จัดการระบบพักเงินกลาง (Escrow 70% / 30%)
            </h2>
            <p className="text-xs text-gray-500">
              ตรวจสลิปเงินพัก 100% อนุมัติโอนงวดที่ 1 (70%) เมื่อเริ่มงาน และโอนงวดที่ 2 (30%) เมื่อส่งมอบเสร็จเรียบร้อย
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowSettings((prev) => !prev)}
          className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50 sm:self-auto"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {showSettings ? 'ซ่อนตั้งค่าบัญชีกลาง' : 'ตั้งค่าบัญชีกลาง'}
        </button>
      </div>

      {/* Platform Bank / PromptPay Settings */}
      {showSettings && (
        <form
          onSubmit={handleSave}
          className="border-b border-gray-200 bg-sky-50/40 px-5 py-4"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-blue-900">
            <Building2 className="h-4 w-4 text-sky-700" />
            <span>บัญชีธนาคาร / พร้อมเพย์สำหรับรับเงินพักของแพลตฟอร์ม</span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700">ธนาคาร</label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="เช่น กสิกรไทย (KBank)"
                className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700">ชื่อบัญชี</label>
              <input
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="ชื่อบัญชีกลางของแพลตฟอร์ม"
                className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700">เลขที่บัญชี</label>
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="xxx-x-xxxxx-x"
                className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs tabular-nums focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700">พร้อมเพย์ (ถ้ามี)</label>
              <input
                type="text"
                value={promptPayId}
                onChange={(e) => setPromptPayId(e.target.value)}
                placeholder="เบอร์โทร / เลขนิติบุคคล"
                className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs tabular-nums focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-gray-700">
                ข้อความแนะนำลูกค้า (แสดงในหน้าชำระเงินพัก)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="เช่น กรุณาแนบสลิปที่มีเวลาและเลขอ้างอิงชัดเจน แอดมินตรวจสอบภายใน 15-30 นาที"
                className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs focus:border-sky-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'กำลังบันทึก...' : 'บันทึกบัญชีกลาง'}
            </button>
          </div>
        </form>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 border-b border-gray-200 p-5 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4">
          <p className="text-xs font-medium text-gray-600">เงินพักคงค้างในระบบ</p>
          <p className="mt-1 text-xl font-bold text-blue-900 tabular-nums">
            {formatThaiCurrency(metrics.heldTotal)}
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4">
          <p className="text-xs font-medium text-gray-600">โอนจ่ายช่างสะสม</p>
          <p className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
            {formatThaiCurrency(metrics.releasedTotal)}
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4">
          <p className="inline-flex items-center gap-1 text-xs font-medium text-gray-600">
            <Clock className="h-3.5 w-3.5 text-amber-600" />
            รอตรวจสลิป / ปล่อยงวด
          </p>
          <p className="mt-1 text-xl font-bold text-amber-700 tabular-nums">
            {metrics.actionCount} รายการ
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4">
          <p className="inline-flex items-center gap-1 text-xs font-medium text-gray-600">
            <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
            ข้อพิพาท
          </p>
          <p
            className={`mt-1 text-xl font-bold tabular-nums ${
              metrics.disputeCount > 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {metrics.disputeCount} รายการ
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-gray-100 p-1">
          {(
            [
              { id: 'all', label: `ทั้งหมด (${escrowPayments.length})` },
              { id: 'action', label: `รอดำเนินการ (${metrics.actionCount})` },
              { id: 'active', label: 'กำลังดำเนินงาน' },
              { id: 'disputed', label: `ข้อพิพาท (${metrics.disputeCount})` },
              { id: 'done', label: 'ปิดยอดแล้ว' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                filter === opt.id
                  ? 'bg-white text-blue-900 shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] divide-y divide-gray-200 text-left text-sm">
          <thead className="bg-gray-50 text-xs font-semibold text-gray-600">
            <tr>
              <th className="px-5 py-3">งาน / คู่สัญญา</th>
              <th className="px-4 py-3 text-right">ยอดรวม</th>
              <th className="px-4 py-3 text-right">งวด 1 (70%)</th>
              <th className="px-4 py-3 text-right">งวด 2 (30%)</th>
              <th className="px-4 py-3">สถานะพักเงิน</th>
              <th className="px-5 py-3 text-right">การจัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredEscrows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-sm text-gray-500">
                  ยังไม่มีรายการพักเงินในหมวดนี้
                </td>
              </tr>
            ) : (
              filteredEscrows.map((item) => {
                const meta = ESCROW_STATUS_META[item.status];
                const job = jobs.find((j) => j.id === item.jobId);
                return (
                  <tr key={item.id} className="hover:bg-gray-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{item.jobTitle}</p>
                      <p className="mt-0.5 text-xs text-gray-500">
                        ลูกค้า: {item.customerName} → ช่าง: {item.technicianName} ·{' '}
                        {formatThaiDate(item.updatedAt)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatThaiCurrency(item.totalAmount)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs font-semibold text-blue-900 tabular-nums whitespace-nowrap">
                      {formatThaiCurrency(item.firstTrancheAmount)}
                      {item.firstReleasedAt && (
                        <CheckCircle2 className="ml-1 inline h-3.5 w-3.5 text-emerald-600" />
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                      {formatThaiCurrency(item.secondTrancheAmount)}
                      {item.secondReleasedAt && (
                        <CheckCircle2 className="ml-1 inline h-3.5 w-3.5 text-emerald-600" />
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                      >
                        {meta.shortLabel}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={!job}
                        onClick={() => job && onOpenEscrow(job)}
                        className="rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        ตรวจ / จัดการ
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
  );
}
