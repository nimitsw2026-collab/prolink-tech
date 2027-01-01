import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  ImagePlus,
  Plus,
  Save,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { CATEGORIES, CATEGORY_MAP, PORTFOLIO_PRESETS } from '../data/seed';
import {
  JobApplication,
  JobPost,
  PortfolioItem,
  TechnicianProfile,
  TechnicianType,
  TradeCategory,
} from '../types';
import { formatThaiCurrency, formatThaiDate } from '../utils/storage';
import { SmartImage } from './SmartImage';

interface TechnicianViewProps {
  technicians: TechnicianProfile[];
  currentUserUid: string;
  isAdmin: boolean;
  activeTechId: string;
  onChangeActiveTechId: (id: string) => void;
  onSaveProfile: (profile: TechnicianProfile, isNew: boolean) => void;
  jobs: JobPost[];
  applications: JobApplication[];
  onApplyJob: (jobId: string, technician: TechnicianProfile, message: string) => void;
  onNotify?: (text: string, tone?: 'success' | 'info' | 'warning') => void;
  defaultTab?: 'profile' | 'jobs';
}

const STATUS_LABEL: Record<TechnicianProfile['status'], { text: string; className: string }> = {
  approved: { text: 'อนุมัติแล้ว · แสดงผลหน้าแรก', className: 'text-emerald-700' },
  pending: { text: 'รออนุมัติจากแอดมิน', className: 'text-amber-700' },
  suspended: { text: 'ถูกระงับการใช้งานชั่วคราว', className: 'text-red-700' },
};

export function TechnicianView({
  technicians,
  currentUserUid,
  isAdmin,
  activeTechId,
  onChangeActiveTechId,
  onSaveProfile,
  jobs,
  applications,
  onApplyJob,
  onNotify,
  defaultTab = 'profile',
}: TechnicianViewProps) {
  const [activeTab, setActiveTab] = useState<'profile' | 'jobs'>(defaultTab);
  const [isCreatingNew, setIsCreatingNew] = useState(false);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  // Normal users can only edit profiles bound to their own Firebase user.uid
  const manageableTechnicians = useMemo(
    () => (isAdmin ? technicians : technicians.filter((t) => t.ownerUid === currentUserUid)),
    [isAdmin, technicians, currentUserUid]
  );

  const activeProfile = useMemo(
    () =>
      manageableTechnicians.find((t) => t.id === activeTechId) || manageableTechnicians[0],
    [manageableTechnicians, activeTechId]
  );

  // Editable form state
  const [name, setName] = useState('');
  const [type, setType] = useState<TechnicianType>('individual');
  const [teamSize, setTeamSize] = useState(4);
  const [categories, setCategories] = useState<TradeCategory[]>(['network']);
  const [phone, setPhone] = useState('');
  const [lineId, setLineId] = useState('');
  const [serviceArea, setServiceArea] = useState('');
  const [experienceYears, setExperienceYears] = useState(3);
  const [bio, setBio] = useState('');
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [formError, setFormError] = useState('');

  // Portfolio add fields
  const [pfTitle, setPfTitle] = useState('');
  const [pfDesc, setPfDesc] = useState('');
  const [pfImageUrl, setPfImageUrl] = useState(PORTFOLIO_PRESETS[0].url);
  const [pfYear, setPfYear] = useState('2026');

  // Job board state
  const [jobCategoryFilter, setJobCategoryFilter] = useState<'all' | TradeCategory>('all');
  const [applyingJob, setApplyingJob] = useState<JobPost | null>(null);
  const [applyMessage, setApplyMessage] = useState('');

  useEffect(() => {
    if (isCreatingNew) return;
    if (!activeProfile) {
      setName('');
      setType('individual');
      setTeamSize(3);
      setCategories(['network']);
      setPhone('');
      setLineId('');
      setServiceArea('');
      setExperienceYears(2);
      setBio('');
      setPortfolio([]);
      setFormError('');
      return;
    }
    setName(activeProfile.name);
    setType(activeProfile.type);
    setTeamSize(activeProfile.type === 'team' ? Math.max(2, activeProfile.teamSize) : 4);
    setCategories(activeProfile.categories);
    setPhone(activeProfile.phone);
    setLineId(activeProfile.lineId || '');
    setServiceArea(activeProfile.serviceArea);
    setExperienceYears(activeProfile.experienceYears);
    setBio(activeProfile.bio);
    setPortfolio(activeProfile.portfolio);
    setFormError('');
  }, [activeProfile, isCreatingNew]);

  const startCreateNew = () => {
    setIsCreatingNew(true);
    setName('');
    setType('individual');
    setTeamSize(3);
    setCategories(['network']);
    setPhone('');
    setLineId('');
    setServiceArea('');
    setExperienceYears(2);
    setBio('');
    setPortfolio([]);
    setFormError('');
  };

  const cancelCreateNew = () => {
    setIsCreatingNew(false);
    setFormError('');
  };

  const toggleCategory = (catId: TradeCategory) => {
    setCategories((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const handleAddPortfolio = () => {
    if (!pfTitle.trim()) return;
    const newItem: PortfolioItem = {
      id: `pf-${Date.now()}`,
      title: pfTitle.trim(),
      description: pfDesc.trim() || 'ผลงานติดตั้งและตรวจสอบมาตรฐานหน้างาน',
      imageUrl: pfImageUrl.trim() || PORTFOLIO_PRESETS[0].url,
      completedYear: pfYear || '2026',
    };
    setPortfolio((prev) => [newItem, ...prev]);
    setPfTitle('');
    setPfDesc('');
  };

  const handleRemovePortfolio = (itemId: string) => {
    setPortfolio((prev) => prev.filter((item) => item.id !== itemId));
  };

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !serviceArea.trim()) {
      setFormError('กรุณากรอกชื่อช่าง/ทีมช่าง เบอร์ติดต่อ และพื้นที่ให้บริการให้ครบถ้วน');
      return;
    }
    if (categories.length === 0) {
      setFormError('กรุณาเลือกหมวดหมู่ที่รับงานอย่างน้อย 1 สายงาน');
      return;
    }

    const normalizedTeamSize = type === 'team' ? Math.min(10, Math.max(2, Number(teamSize) || 2)) : 1;
    setFormError('');

    const shouldCreateNew = isCreatingNew || !activeProfile;
    const payload: TechnicianProfile = shouldCreateNew
      ? {
          id: `tech-${Date.now()}`,
          name: name.trim(),
          type,
          teamSize: normalizedTeamSize,
          categories,
          phone: phone.trim(),
          lineId: lineId.trim(),
          serviceArea: serviceArea.trim(),
          experienceYears: Math.max(0, Number(experienceYears) || 0),
          bio: bio.trim() || 'พร้อมให้บริการและเข้าสำรวจหน้างานตามนัดหมาย',
          portfolio,
          status: 'approved', // Auto-visible immediately so customer view reflects save, Admin can suspend/toggle
          featured: false,
          ownerUid: currentUserUid,
          updatedAt: new Date().toISOString().slice(0, 10),
        }
      : {
          ...activeProfile,
          name: name.trim(),
          type,
          teamSize: normalizedTeamSize,
          categories,
          phone: phone.trim(),
          lineId: lineId.trim(),
          serviceArea: serviceArea.trim(),
          experienceYears: Math.max(0, Number(experienceYears) || 0),
          bio: bio.trim(),
          portfolio,
          ownerUid: activeProfile.ownerUid || currentUserUid,
          updatedAt: new Date().toISOString().slice(0, 10),
        };

    onSaveProfile(payload, shouldCreateNew);
    setIsCreatingNew(false);
  };

  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      if (job.status !== 'open') return false;
      if (jobCategoryFilter !== 'all' && job.category !== jobCategoryFilter) return false;
      return true;
    });
  }, [jobs, jobCategoryFilter]);

  const appliedJobIds = useMemo(() => {
    if (!activeProfile) return new Set<string>();
    return new Set(
      applications.filter((app) => app.technicianId === activeProfile.id).map((app) => app.jobId)
    );
  }, [applications, activeProfile]);

  const handleConfirmApply = (e: FormEvent) => {
    e.preventDefault();
    if (!applyingJob || !activeProfile) return;
    onApplyJob(
      applyingJob.id,
      activeProfile,
      applyMessage.trim() || 'สนใจรับงานนี้ครับ พร้อมเข้าสำรวจหน้างานและเสนอราคา'
    );
    setApplyMessage('');
    setApplyingJob(null);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header & Account Switcher */}
      <div className="flex flex-col gap-4 border-b border-gray-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">พื้นที่สำหรับช่างและทีมช่าง</h1>
          <p className="mt-1 text-sm text-gray-600">
            จัดการโปรไฟล์ เพิ่มรูปผลงาน และกดสมัครรับงานที่ลูกค้าประกาศหาช่างได้ทันที
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isCreatingNew && manageableTechnicians.length > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor="active-tech-select" className="text-xs font-medium text-gray-600 whitespace-nowrap">
                โปรไฟล์ที่ใช้งาน:
              </label>
              <select
                id="active-tech-select"
                value={activeProfile?.id || ''}
                onChange={(e) => onChangeActiveTechId(e.target.value)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-900 focus:border-sky-600 focus:outline-none"
              >
                {manageableTechnicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.type === 'team' ? `ทีม ${t.teamSize} คน` : 'คนเดียว'})
                  </option>
                ))}
              </select>
            </div>
          )}

          {manageableTechnicians.length > 0 &&
            (isCreatingNew ? (
              <button
                type="button"
                onClick={cancelCreateNew}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 whitespace-nowrap"
              >
                ยกเลิกการสร้างใหม่
              </button>
            ) : (
              <button
                type="button"
                onClick={startCreateNew}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-900 bg-white px-4 py-2 text-sm font-semibold text-blue-900 transition-colors hover:bg-blue-50 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                สร้างโปรไฟล์ใหม่
              </button>
            ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex items-center gap-2 border-b border-gray-200">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'profile'
              ? 'border-blue-900 text-blue-900'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <User className="h-4 w-4" />
          จัดการโปรไฟล์ตนเอง
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('jobs')}
          className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'jobs'
              ? 'border-blue-900 text-blue-900'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <ClipboardList className="h-4 w-4" />
          งานที่ลูกค้าโพสต์หาช่าง
          <span className="tabular-nums text-xs text-sky-700">
            ({jobs.filter((j) => j.status === 'open').length})
          </span>
        </button>
      </div>

      {/* Tab 1: Profile Management */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="mt-6 space-y-6">
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {isCreatingNew ? 'สร้างโปรไฟล์ช่าง / ทีมช่างใหม่' : 'แก้ไขข้อมูลโปรไฟล์ช่าง'}
                </h2>
                {!isCreatingNew && activeProfile && (
                  <p className={`mt-0.5 text-xs font-medium ${STATUS_LABEL[activeProfile.status].className}`}>
                    สถานะ: {STATUS_LABEL[activeProfile.status].text}
                  </p>
                )}
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
              >
                <Save className="h-4 w-4" />
                บันทึกโปรไฟล์
              </button>
            </div>

            {formError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {formError}
              </div>
            )}

            {/* Type selection */}
            <div className="mt-6">
              <p className="text-sm font-semibold text-gray-800">รูปแบบการให้บริการ</p>
              <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:max-w-xl">
                <button
                  type="button"
                  onClick={() => setType('individual')}
                  className={`flex items-center gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                    type === 'individual'
                      ? 'border-blue-900 bg-blue-50 text-blue-900'
                      : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <User className="h-5 w-5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold">ช่างคนเดียว</p>
                    <p className="text-xs opacity-80">เหมาะสำหรับงานติดตั้ง/ซ่อมขนาดเล็ก</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setType('team')}
                  className={`flex items-center gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                    type === 'team'
                      ? 'border-blue-900 bg-blue-50 text-blue-900'
                      : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <Users className="h-5 w-5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold">ทีมช่าง 2-10 คน</p>
                    <p className="text-xs opacity-80">รองรับงานโครงการ อาคาร และโรงงาน</p>
                  </div>
                </button>
              </div>

              {type === 'team' && (
                <div className="mt-4 max-w-xs">
                  <label htmlFor="team-size" className="block text-sm font-semibold text-gray-800">
                    จำนวนสมาชิกในทีม (2-10 คน)
                  </label>
                  <input
                    id="team-size"
                    type="number"
                    min={2}
                    max={10}
                    value={teamSize}
                    onChange={(e) => setTeamSize(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 tabular-nums focus:border-sky-600 focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Categories multi-select */}
            <div className="mt-6">
              <p className="text-sm font-semibold text-gray-800">
                หมวดหมู่ที่รับงาน (เลือกได้มากกว่า 1 สายงาน)
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {CATEGORIES.map((cat) => {
                  const checked = categories.includes(cat.id);
                  return (
                    <label
                      key={cat.id}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm transition-colors ${
                        checked
                          ? 'border-sky-600 bg-sky-50 font-semibold text-blue-900'
                          : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCategory(cat.id)}
                        className="h-4 w-4 rounded border-gray-300 text-blue-900 focus:ring-sky-600"
                      />
                      <span>{cat.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Details */}
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="tech-name" className="block text-sm font-semibold text-gray-800">
                  ชื่อช่าง / ชื่อทีมช่าง <span className="text-red-600">*</span>
                </label>
                <input
                  id="tech-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="เช่น ทีมช่างสมาร์ทเน็ตเวิร์ค"
                  className="mt-1.5 w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="tech-phone" className="block text-sm font-semibold text-gray-800">
                  เบอร์โทรศัพท์ติดต่อ <span className="text-red-600">*</span>
                </label>
                <input
                  id="tech-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="08X-XXX-XXXX"
                  className="mt-1.5 w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 tabular-nums focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="tech-area" className="block text-sm font-semibold text-gray-800">
                  พื้นที่ให้บริการ <span className="text-red-600">*</span>
                </label>
                <input
                  id="tech-area"
                  type="text"
                  value={serviceArea}
                  onChange={(e) => setServiceArea(e.target.value)}
                  placeholder="เช่น กรุงเทพมหานคร, นนทบุรี, ปทุมธานี"
                  className="mt-1.5 w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tech-line" className="block text-sm font-semibold text-gray-800">
                    LINE ID (ถ้ามี)
                  </label>
                  <input
                    id="tech-line"
                    type="text"
                    value={lineId}
                    onChange={(e) => setLineId(e.target.value)}
                    placeholder="@prolink"
                    className="mt-1.5 w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="tech-exp" className="block text-sm font-semibold text-gray-800">
                    ประสบการณ์ (ปี)
                  </label>
                  <input
                    id="tech-exp"
                    type="number"
                    min={0}
                    max={50}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 tabular-nums focus:border-sky-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="mt-4">
              <label htmlFor="tech-bio" className="block text-sm font-semibold text-gray-800">
                คำแนะนำตัว / ประสบการณ์และจุดเด่นของงาน
              </label>
              <textarea
                id="tech-bio"
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="อธิบายทักษะเฉพาะทาง มาตรฐานงานติดตั้ง เครื่องมือที่มี หรือการรับประกันผลงาน..."
                className="mt-1.5 w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Portfolio Management */}
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900">จัดการรูปภาพผลงาน (Portfolio)</h2>
            <p className="mt-1 text-sm text-gray-600">
              เพิ่มตัวอย่างผลงานที่ผ่านมาเพื่อให้ลูกค้ามั่นใจก่อนตัดสินใจติดต่อ (เลือกรูปจำลองได้ทันทีหรือใส่ URL)
            </p>

            {/* Add portfolio item */}
            <div className="mt-5 grid grid-cols-1 gap-4 rounded-xl bg-gray-50 p-4 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <label htmlFor="pf-title" className="block text-xs font-semibold text-gray-700">
                  ชื่อผลงาน
                </label>
                <input
                  id="pf-title"
                  type="text"
                  value={pfTitle}
                  onChange={(e) => setPfTitle(e.target.value)}
                  placeholder="เช่น ติดตั้งกล้อง CCTV โรงงาน 16 ตัว"
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div className="lg:col-span-4">
                <label htmlFor="pf-desc" className="block text-xs font-semibold text-gray-700">
                  รายละเอียดสั้น ๆ
                </label>
                <input
                  id="pf-desc"
                  type="text"
                  value={pfDesc}
                  onChange={(e) => setPfDesc(e.target.value)}
                  placeholder="เช่น เดินท่อ EMT เรียบร้อย ดูผ่านมือถือได้"
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div className="lg:col-span-2">
                <label htmlFor="pf-preset" className="block text-xs font-semibold text-gray-700">
                  เลือกรูปผลงาน
                </label>
                <select
                  id="pf-preset"
                  value={pfImageUrl}
                  onChange={(e) => setPfImageUrl(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
                >
                  {PORTFOLIO_PRESETS.map((preset) => (
                    <option key={preset.url} value={preset.url}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end lg:col-span-2">
                <button
                  type="button"
                  onClick={handleAddPortfolio}
                  disabled={!pfTitle.trim()}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ImagePlus className="h-4 w-4" />
                  เพิ่มผลงาน
                </button>
              </div>
            </div>

            {/* Optional custom URL input */}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <label htmlFor="pf-year" className="text-xs font-medium text-gray-500 whitespace-nowrap">
                ปีที่ดำเนินการ:
              </label>
              <input
                id="pf-year"
                type="text"
                value={pfYear}
                onChange={(e) => setPfYear(e.target.value)}
                className="w-24 rounded-md border border-gray-300 px-2.5 py-1 text-xs text-gray-900 tabular-nums focus:border-sky-600 focus:outline-none"
              />
              <span className="text-xs text-gray-400">
                * หลังเพิ่มหรือลบผลงาน กรุณากดปุ่ม &ldquo;บันทึกโปรไฟล์&rdquo; เพื่ออัปเดตไปหน้ารวมช่าง
              </span>
            </div>

            {/* Existing portfolio grid */}
            {portfolio.length === 0 ? (
              <p className="mt-5 rounded-lg border border-dashed border-gray-300 px-4 py-8 text-center text-sm text-gray-500">
                ยังไม่มีรายการผลงาน กรุณาเพิ่มตัวอย่างผลงานด้านบน
              </p>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {portfolio.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-white"
                  >
                    <SmartImage
                      src={item.imageUrl}
                      alt={item.title}
                      fallbackLabel={item.title}
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <div className="flex flex-1 flex-col p-3.5">
                      <p className="text-sm font-semibold text-gray-900">{item.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-gray-600">{item.description}</p>
                      <div className="mt-auto flex items-center justify-between pt-3">
                        <span className="text-xs text-gray-400 tabular-nums">
                          ปี {item.completedYear}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemovePortfolio(item.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          ลบ
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 flex justify-end border-t border-gray-100 pt-5">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
              >
                <Save className="h-4 w-4" />
                บันทึกโปรไฟล์ทั้งหมด
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Tab 2: Job Board for Technicians */}
      {activeTab === 'jobs' && (
        <div className="mt-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setJobCategoryFilter('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  jobCategoryFilter === 'all'
                    ? 'bg-blue-900 text-white'
                    : 'bg-gray-200/70 text-gray-700 hover:bg-gray-200'
                }`}
              >
                ทุกสายงาน
              </button>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setJobCategoryFilter(cat.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    jobCategoryFilter === cat.id
                      ? 'bg-sky-600 text-white'
                      : 'bg-gray-200/70 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {cat.shortLabel}
                </button>
              ))}
            </div>
            <p className="text-sm text-gray-600 tabular-nums">
              เปิดรับสมัคร {filteredJobs.length} งาน
            </p>
          </div>

          {filteredJobs.length === 0 ? (
            <div className="rounded-xl border border-gray-200 bg-white px-6 py-14 text-center">
              <p className="text-sm font-medium text-gray-700">
                ไม่มีประกาศงานที่เปิดรับสมัครในหมวดหมู่นี้
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredJobs.map((job) => {
                const alreadyApplied = appliedJobIds.has(job.id);
                const appCount = applications.filter((a) => a.jobId === job.id).length;

                return (
                  <article
                    key={job.id}
                    className="rounded-xl border border-gray-200 bg-white p-5 transition-shadow hover:shadow-sm"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-gray-500">
                          <span className="font-semibold text-sky-700">
                            {CATEGORY_MAP[job.category].label}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>จังหวัด {job.province}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {job.preferredType === 'team'
                              ? 'ต้องการทีมช่าง 2-10 คน'
                              : job.preferredType === 'individual'
                              ? 'ต้องการช่างคนเดียว'
                              : 'ไม่จำกัดรูปแบบช่าง'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>ลงประกาศ {formatThaiDate(job.createdAt)}</span>
                        </div>

                        <h3 className="mt-2 text-lg font-bold text-slate-900">{job.title}</h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-gray-700">
                          {job.description}
                        </p>

                        <p className="mt-3 text-xs text-gray-500">
                          ผู้ว่าจ้าง: {job.customerName}
                          <span aria-hidden="true" className="mx-2">
                            ·
                          </span>
                          ติดต่อ: <span className="tabular-nums font-medium">{job.customerPhone}</span>
                          <span aria-hidden="true" className="mx-2">
                            ·
                          </span>
                          <span className="tabular-nums">ผู้สมัครแล้ว {appCount} ราย</span>
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-row items-center justify-between gap-4 border-t border-gray-100 pt-3 lg:flex-col lg:items-end lg:border-t-0 lg:pt-0">
                        <div className="text-left lg:text-right">
                          <p className="text-xs text-gray-500">งบประมาณ</p>
                          <p className="text-xl font-bold text-blue-900 tabular-nums">
                            {formatThaiCurrency(job.budget)}
                          </p>
                        </div>

                        {alreadyApplied ? (
                          <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700">
                            <CheckCircle2 className="h-4 w-4" />
                            สมัครรับงานแล้ว
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (!activeProfile) {
                                setActiveTab('profile');
                                onNotify?.('กรุณาสร้างและบันทึกโปรไฟล์ช่างของคุณก่อนกดสมัครรับงาน', 'info');
                                return;
                              }
                              setApplyingJob(job);
                            }}
                            className="rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
                          >
                            สมัครรับงานนี้
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Apply Confirmation Modal */}
      {applyingJob && activeProfile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setApplyingJob(null);
          }}
        >
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <h3 className="text-lg font-bold text-blue-900">ยืนยันการสมัครรับงาน</h3>
              <button
                type="button"
                onClick={() => setApplyingJob(null)}
                aria-label="ปิดหน้าต่าง"
                className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmApply} className="space-y-4 p-6">
              <div className="rounded-lg bg-gray-50 p-3.5">
                <p className="text-xs text-gray-500">งานที่กำลังสมัคร</p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">{applyingJob.title}</p>
                <p className="mt-1 text-xs text-gray-600">
                  งบประมาณ {formatThaiCurrency(applyingJob.budget)} · {applyingJob.province}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-gray-500">สมัครในนามโปรไฟล์</p>
                <p className="mt-0.5 text-sm font-semibold text-blue-900">
                  {activeProfile.name} (
                  {activeProfile.type === 'team' ? `ทีมช่าง ${activeProfile.teamSize} คน` : 'ช่างคนเดียว'})
                </p>
              </div>

              <div>
                <label htmlFor="apply-message" className="block text-sm font-semibold text-gray-800">
                  ข้อความเสนอตัวถึงลูกค้า (ไม่บังคับ)
                </label>
                <textarea
                  id="apply-message"
                  rows={3}
                  value={applyMessage}
                  onChange={(e) => setApplyMessage(e.target.value)}
                  placeholder="ระบุวันที่สะดวกเข้าสำรวจหน้างาน หรือจุดเด่นของทีมคุณ..."
                  className="mt-1.5 w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setApplyingJob(null)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-900 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  ยืนยันสมัครรับงาน
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
