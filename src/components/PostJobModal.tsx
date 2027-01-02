import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, LocateFixed, X } from 'lucide-react';
import { CATEGORIES, THAI_PROVINCES } from '../data/seed';
import { GeoPoint, JobPost, TechnicianType, TradeCategory } from '../types';
import { requestCurrentLocation } from '../utils/location';
import { CustomSelect } from './CustomSelect';

interface PostJobModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitJob: (job: Omit<JobPost, 'id' | 'status' | 'createdAt'>) => void;
  editingJob?: JobPost | null;
  onUpdateJob?: (
    jobId: string,
    job: Omit<JobPost, 'id' | 'status' | 'createdAt' | 'customerUid'>
  ) => void;
}

export function PostJobModal({
  isOpen,
  onClose,
  onSubmitJob,
  editingJob = null,
  onUpdateJob,
}: PostJobModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TradeCategory>('network');
  const [preferredType, setPreferredType] = useState<'any' | TechnicianType>('any');
  const [budget, setBudget] = useState('');
  const [province, setProvince] = useState('กรุงเทพมหานคร');
  const [location, setLocation] = useState<GeoPoint | undefined>(undefined);
  const [isLocating, setIsLocating] = useState(false);
  const [locationHint, setLocationHint] = useState('');
  const [description, setDescription] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingJob) {
      setTitle(editingJob.title);
      setCategory(editingJob.category);
      setPreferredType(editingJob.preferredType);
      setBudget(String(editingJob.budget));
      setProvince(editingJob.province);
      setLocation(editingJob.location);
      setDescription(editingJob.description);
      setCustomerName(editingJob.customerName);
      setCustomerPhone(editingJob.customerPhone);
    } else {
      setTitle('');
      setCategory('network');
      setPreferredType('any');
      setBudget('');
      setProvince('กรุงเทพมหานคร');
      setLocation(undefined);
      setDescription('');
      setCustomerName('');
      setCustomerPhone('');
    }
    setLocationHint('');
    setError('');
  }, [isOpen, editingJob]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingJob);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numericBudget = Number(budget.replace(/,/g, ''));
    if (!title.trim() || !description.trim() || !customerName.trim() || !customerPhone.trim()) {
      setError('กรุณากรอกข้อมูลสำคัญให้ครบถ้วน');
      return;
    }
    if (Number.isNaN(numericBudget) || numericBudget <= 0) {
      setError('กรุณาระบุงบประมาณโดยประมาณเป็นตัวเลขที่มากกว่า 0');
      return;
    }
    setError('');
    const payload = {
      title: title.trim(),
      category,
      preferredType,
      budget: numericBudget,
      province,
      ...(location ? { location } : {}),
      description: description.trim(),
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
    };
    if (editingJob && onUpdateJob) {
      onUpdateJob(editingJob.id, payload);
    } else {
      onSubmitJob(payload);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-job-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <div>
            <h2 id="post-job-modal-title" className="text-lg font-bold text-blue-900">
              {isEditing ? 'แก้ไขประกาศหาช่าง' : 'โพสต์ประกาศหาช่าง / ทีมช่าง'}
            </h2>
            <p className="mt-0.5 text-sm text-gray-500">
              {isEditing
                ? 'ปรับปรุงรายละเอียดงาน งบประมาณ หรือข้อมูลติดต่อของคุณ'
                : 'ระบุรายละเอียดงานเพื่อให้ช่างที่มีความเชี่ยวชาญเข้ามาสมัครรับงาน'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="job-title" className="block text-sm font-semibold text-gray-800">
              หัวข้องานที่ต้องการว่าจ้าง <span className="text-red-600">*</span>
            </label>
            <input
              id="job-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น เดินสาย LAN 20 จุด หรือติดตั้งกล้องวงจรปิด 8 ตัว"
              className="mt-1.5 w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 transition-colors focus:border-sky-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="job-category" className="block text-sm font-semibold text-gray-800">
                ประเภทงาน
              </label>
              <CustomSelect
                id="job-category"
                sheetTitle="เลือกประเภทงาน"
                value={category}
                onChange={(val) => setCategory(val as TradeCategory)}
                options={CATEGORIES.map((cat) => ({
                  value: cat.id,
                  label: cat.label,
                }))}
                className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="job-type" className="block text-sm font-semibold text-gray-800">
                รูปแบบช่างที่ต้องการ
              </label>
              <CustomSelect
                id="job-type"
                sheetTitle="เลือกรูปแบบช่างที่ต้องการ"
                value={preferredType}
                onChange={(val) => setPreferredType(val as 'any' | TechnicianType)}
                options={[
                  { value: 'any', label: 'ไม่จำกัด', sublabel: 'ช่างคนเดียว / ทีมช่าง' },
                  { value: 'individual', label: 'ช่างคนเดียว' },
                  { value: 'team', label: 'ทีมช่าง 2-10 คน' },
                ]}
                className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="job-budget" className="block text-sm font-semibold text-gray-800">
                งบประมาณโดยประมาณ (บาท) <span className="text-red-600">*</span>
              </label>
              <input
                id="job-budget"
                type="number"
                min={500}
                step={100}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="เช่น 25000"
                className="mt-1.5 w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 tabular-nums focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="job-province" className="block text-sm font-semibold text-gray-800">
                จังหวัด / พื้นที่หน้างาน
              </label>
              <CustomSelect
                id="job-province"
                sheetTitle="เลือกจังหวัด / พื้นที่หน้างาน"
                value={province}
                onChange={(val) => setProvince(val)}
                options={THAI_PROVINCES.map((prov) => ({
                  value: prov,
                  label: prov,
                }))}
                className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-lg border border-sky-100 bg-sky-50/50 px-3.5 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-800">
                  แนบตำแหน่งหน้างานโดยประมาณ (ไม่บังคับ)
                </p>
                <p className="mt-0.5 text-[11px] text-gray-600">
                  ช่วยให้ช่างใกล้พื้นที่ค้นพบงานของคุณง่ายขึ้น (ปัดเศษพิกัด ~100 เมตร เพื่อความเป็นส่วนตัว)
                </p>
              </div>
              <button
                type="button"
                disabled={isLocating}
                onClick={async () => {
                  setLocationHint('');
                  setIsLocating(true);
                  try {
                    const point = await requestCurrentLocation();
                    setLocation(point);
                    if (point.label && THAI_PROVINCES.includes(point.label)) {
                      setProvince(point.label);
                    }
                    setLocationHint(
                      `แนบพิกัดใกล้${point.label ? ` ${point.label}` : 'ตำแหน่งของคุณ'}แล้ว`
                    );
                  } catch (err) {
                    setLocationHint(
                      err instanceof Error ? err.message : 'ไม่สามารถระบุตำแหน่งได้'
                    );
                  } finally {
                    setIsLocating(false);
                  }
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                {isLocating ? 'กำลังหาพิกัด...' : location ? 'อัปเดตพิกัด' : 'ใช้ตำแหน่งหน้างาน (GPS)'}
              </button>
            </div>

            {location && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {location.label ? `ใกล้ ${location.label}` : 'แนบพิกัดแล้ว'}{' '}
                  <span className="tabular-nums text-gray-500">
                    ({location.lat.toFixed(3)}, {location.lng.toFixed(3)})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLocation(undefined);
                    setLocationHint('');
                  }}
                  className="text-gray-500 hover:text-red-600"
                >
                  ลบพิกัด
                </button>
              </div>
            )}
            {!location && locationHint && (
              <p className="mt-2 text-xs font-medium text-red-600">{locationHint}</p>
            )}
          </div>

          <div>
            <label htmlFor="job-description" className="block text-sm font-semibold text-gray-800">
              รายละเอียดงาน <span className="text-red-600">*</span>
            </label>
            <textarea
              id="job-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="อธิบายขอบเขตงาน จำนวนจุดติดตั้ง สภาพหน้างาน และช่วงเวลาที่สะดวก..."
              className="mt-1.5 w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-gray-100 pt-4 sm:grid-cols-2">
            <div>
              <label htmlFor="customer-name" className="block text-sm font-semibold text-gray-800">
                ชื่อผู้ติดต่อ / บริษัท <span className="text-red-600">*</span>
              </label>
              <input
                id="customer-name"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="เช่น คุณสมชาย (บจก. เอบีซี)"
                className="mt-1.5 w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="customer-phone" className="block text-sm font-semibold text-gray-800">
                เบอร์โทรศัพท์ติดต่อ <span className="text-red-600">*</span>
              </label>
              <input
                id="customer-phone"
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="08X-XXX-XXXX"
                className="mt-1.5 w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 tabular-nums focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-900 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
            >
              {isEditing ? 'บันทึกการแก้ไข' : 'ลงประกาศหาช่าง'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
