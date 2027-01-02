import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Droplets,
  Flame,
  Hammer,
  Layers,
  Lock,
  MapPin,
  Paintbrush,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sofa,
  Square,
  Star,
  Trash2,
  Unlock,
  User,
  Users,
} from 'lucide-react';
import { CATEGORIES, CATEGORY_MAP, IMAGE_ASSETS, UPCOMING_CATEGORIES } from '../data/seed';
import {
  JobApplication,
  JobPost,
  TechnicianProfile,
  TechnicianType,
  TradeCategory,
} from '../types';
import { formatThaiCurrency, formatThaiDate } from '../utils/storage';
import { SmartImage } from './SmartImage';

interface CustomerViewProps {
  technicians: TechnicianProfile[];
  jobs: JobPost[];
  applications: JobApplication[];
  selectedCategory: 'all' | TradeCategory;
  currentUserUid?: string;
  isAdmin?: boolean;
  onSelectCategory: (cat: 'all' | TradeCategory) => void;
  onOpenPostJob: () => void;
  onViewTechnician: (tech: TechnicianProfile) => void;
  onGoToApplyJobs: () => void;
  onViewJobApplicants?: (job: JobPost) => void;
  onEditJob?: (job: JobPost) => void;
  onToggleJobStatus?: (jobId: string) => void;
  onDeleteJob?: (jobId: string) => void;
}

export function CustomerView({
  technicians,
  jobs,
  applications,
  selectedCategory,
  currentUserUid,
  isAdmin = false,
  onSelectCategory,
  onOpenPostJob,
  onViewTechnician,
  onGoToApplyJobs,
  onViewJobApplicants,
  onEditJob,
  onToggleJobStatus,
  onDeleteJob,
}: CustomerViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [selectedType, setSelectedType] = useState<'all' | TechnicianType>('all');
  const [confirmDeleteJob, setConfirmDeleteJob] = useState<JobPost | null>(null);

  const approvedTechnicians = useMemo(
    () => technicians.filter((t) => t.status === 'approved'),
    [technicians]
  );

  const filteredTechnicians = useMemo(() => {
    const q = appliedQuery.trim().toLowerCase();
    return approvedTechnicians
      .filter((tech) => {
        if (selectedCategory !== 'all' && !tech.categories.includes(selectedCategory)) {
          return false;
        }
        if (selectedType !== 'all' && tech.type !== selectedType) {
          return false;
        }
        if (q) {
          const categoryNames = tech.categories.map((c) => CATEGORY_MAP[c].label).join(' ');
          const haystack =
            `${tech.name} ${tech.serviceArea} ${tech.bio} ${categoryNames}`.toLowerCase();
          return haystack.includes(q);
        }
        return true;
      })
      .sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [approvedTechnicians, selectedCategory, selectedType, appliedQuery]);

  const openJobs = useMemo(
    () => jobs.filter((job) => job.status === 'open').slice(0, 6),
    [jobs]
  );

  const myJobs = useMemo(() => {
    if (!currentUserUid) return [];
    return jobs.filter((job) => job.customerUid === currentUserUid);
  }, [jobs, currentUserUid]);

  const applicantCountByJob = useMemo(() => {
    const map: Record<string, number> = {};
    applications.forEach((app) => {
      map[app.jobId] = (map[app.jobId] || 0) + 1;
    });
    return map;
  }, [applications]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedQuery(searchInput);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedQuery('');
    onSelectCategory('all');
    setSelectedType('all');
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-blue-900 text-white">
        <div className="mx-auto max-w-7xl px-4 pb-10 pt-7 sm:px-6 sm:pb-12 sm:pt-8 lg:px-8 lg:pb-12 lg:pt-9">
          <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-7">
              <h1 className="text-balance text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl lg:text-[2.5rem]">
                รวมช่างมืออาชีพและทีมช่าง ครบจบในที่เดียว
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-blue-100 sm:text-base">
                ค้นหาช่างรายบุคคลหรือทีมช่าง 2-10 คน ดูผลงานและติดต่อได้โดยตรง หรือโพสต์ประกาศเพื่อให้ช่างเสนองานทันที
              </p>

              <div className="mt-5">
                <button
                  type="button"
                  onClick={onOpenPostJob}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-sky-500 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-sky-400"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.5} />
                  โพสต์ประกาศหาช่าง
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative h-44 overflow-hidden rounded-2xl bg-blue-950 shadow-lg shadow-blue-950/30 sm:h-48 lg:h-[212px]">
                <SmartImage
                  src={IMAGE_ASSETS.heroTeam}
                  alt="ทีมช่างมืออาชีพ PROLINK-TECH กำลังตรวจสอบระบบเน็ตเวิร์คในสำนักงาน"
                  fallbackLabel="PROLINK-TECH"
                  className="h-full w-full object-cover object-center"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Search & Filter Panel */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="-mt-6 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-md shadow-slate-900/5 sm:p-6">
          <form onSubmit={handleSearch} className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="ค้นหาทักษะ งานที่ต้องการ หรือพื้นที่..."
                aria-label="ค้นหาทักษะหรือพื้นที่"
                className="w-full rounded-xl border border-gray-200 bg-gray-50/70 py-2.5 pl-10 pr-3.5 text-sm text-gray-900 placeholder:text-gray-400 transition-colors focus:border-sky-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={selectedCategory}
                onChange={(e) => onSelectCategory(e.target.value as 'all' | TradeCategory)}
                aria-label="เลือกหมวดหมู่ช่าง"
                className="w-full rounded-xl border border-gray-200 bg-gray-50/70 px-3.5 py-2.5 text-sm text-gray-900 transition-colors focus:border-sky-600 focus:bg-white focus:outline-none"
              >
                <option value="all">ทุกหมวดหมู่ ({CATEGORIES.length} สายงาน)</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value as 'all' | TechnicianType)}
                aria-label="เลือกประเภทช่าง"
                className="w-full rounded-xl border border-gray-200 bg-gray-50/70 px-3.5 py-2.5 text-sm text-gray-900 transition-colors focus:border-sky-600 focus:bg-white focus:outline-none"
              >
                <option value="all">ทุกประเภท</option>
                <option value="individual">ช่างคนเดียว</option>
                <option value="team">ทีมช่าง 2-10 คน</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
              >
                ค้นหา
              </button>
            </div>
          </form>

          {/* Single-row category chips (horizontally scrollable on mobile) */}
          <div className="mt-4 flex flex-nowrap items-center gap-2 overflow-x-auto border-t border-gray-100 pt-4 scrollbar-none">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className={`shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-blue-900 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              ทั้งหมด
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  selectedCategory === cat.id
                    ? 'bg-sky-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {cat.shortLabel}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Recommended Technicians Directory */}
      <section
        id="technician-directory"
        className="mx-auto max-w-7xl scroll-mt-16 px-4 pt-12 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col gap-2 border-b border-gray-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">ช่างและทีมช่างแนะนำ</h2>
            <p className="mt-1 text-sm text-gray-600">
              แสดงผลเฉพาะโปรไฟล์ที่ผ่านการอนุมัติแล้ว เรียงลำดับโปรไฟล์แนะนำขึ้นก่อน
            </p>
          </div>
          <div className="flex items-center gap-3 text-sm text-gray-600">
            <span className="tabular-nums">พบ {filteredTechnicians.length} โปรไฟล์</span>
            {(appliedQuery || selectedCategory !== 'all' || selectedType !== 'all') && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 font-medium text-sky-700 hover:text-sky-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                ล้างตัวกรอง
              </button>
            )}
          </div>
        </div>

        {filteredTechnicians.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-gray-200/80 bg-white px-6 py-14 text-center shadow-xs">
            <p className="text-base font-semibold text-gray-900">
              ไม่พบช่างหรือทีมช่างที่ตรงกับเงื่อนไขการค้นหา
            </p>
            <p className="mt-1.5 text-sm text-gray-500">
              ลองเปลี่ยนคำค้นหา หรือลงประกาศหาช่างเพื่อให้ช่างติดต่อกลับ
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={handleResetFilters}
                className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                แสดงช่างทั้งหมด
              </button>
              <button
                type="button"
                onClick={onOpenPostJob}
                className="rounded-xl bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                + โพสต์ประกาศหาช่าง
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-7 grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
            {filteredTechnicians.map((tech) => {
              const isTeam = tech.type === 'team';
              const coverPortfolio = tech.portfolio[0];
              const fallbackImage = CATEGORY_MAP[tech.categories[0]]?.sampleImage || IMAGE_ASSETS.heroTeam;
              const visibleCategories = tech.categories.slice(0, 3);
              const extraCount = tech.categories.length - visibleCategories.length;

              return (
                <article
                  key={tech.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-xs transition-all duration-200 hover:border-gray-300/80 hover:shadow-lg hover:shadow-slate-900/5"
                >
                  {/* Portfolio thumbnail */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-gray-100">
                    <SmartImage
                      src={coverPortfolio?.imageUrl || fallbackImage}
                      alt={coverPortfolio?.title || tech.name}
                      fallbackLabel={tech.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    {/* Type & Featured indicator */}
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 font-semibold ${
                          isTeam ? 'text-blue-900' : 'text-sky-700'
                        }`}
                      >
                        {isTeam ? (
                          <Users className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <User className="h-3.5 w-3.5 shrink-0" />
                        )}
                        {isTeam ? `ทีมช่าง ${tech.teamSize} คน` : 'ช่างคนเดียว'}
                      </span>

                      {tech.featured && (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                          แนะนำ
                        </span>
                      )}
                    </div>

                    {/* Avatar & Name */}
                    <div className="mt-3 flex items-center gap-3">
                      {tech.avatarUrl ? (
                        <SmartImage
                          src={tech.avatarUrl}
                          alt={`รูปโปรไฟล์ ${tech.name}`}
                          fallbackLabel={tech.name.charAt(0)}
                          className="h-10 w-10 shrink-0 rounded-full border border-gray-200 object-cover"
                        />
                      ) : (
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-900/10 text-sm font-bold text-blue-900"
                          aria-hidden="true"
                        >
                          {tech.name.trim().charAt(0)}
                        </div>
                      )}
                      <h3 className="min-w-0 flex-1 truncate text-base font-bold leading-snug text-slate-900">
                        {tech.name}
                      </h3>
                    </div>

                    {/* Primary specialties (max 3 tags) */}
                    <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                      {visibleCategories.map((cat) => (
                        <span
                          key={cat}
                          className="rounded-md bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800"
                        >
                          {CATEGORY_MAP[cat].shortLabel}
                        </span>
                      ))}
                      {extraCount > 0 && (
                        <span className="rounded-md bg-gray-100 px-2 py-1 text-xs font-medium text-gray-600 tabular-nums">
                          +{extraCount}
                        </span>
                      )}
                    </div>

                    {/* Service area */}
                    <p className="mt-3 flex items-center gap-1.5 text-sm text-gray-600">
                      <MapPin className="h-4 w-4 shrink-0 text-gray-400" />
                      <span className="truncate">{tech.serviceArea}</span>
                    </p>

                    <div className="mt-auto pt-5">
                      <button
                        type="button"
                        onClick={() => onViewTechnician(tech)}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
                      >
                        ดูโปรไฟล์ & ติดต่อ
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Customer's Own Posted Jobs (Self-service Management) */}
      {myJobs.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 border-b border-gray-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                งานที่ฉันประกาศ ({myJobs.length})
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                ตรวจสอบรายชื่อช่างที่เข้ามาสมัคร เลือกทีมช่าง แก้ไขรายละเอียด หรือปิดรับสมัครได้ด้วยตนเอง
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPostJob}
              className="inline-flex items-center gap-1.5 self-start whitespace-nowrap rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              โพสต์งานใหม่
            </button>
          </div>

          <div className="mt-6 space-y-4">
            {myJobs.map((job) => {
              const appCount = applicantCountByJob[job.id] || 0;
              const isOpen = job.status === 'open';
              const hasSelection = Boolean(job.selectedApplicationId && job.selectedTechnicianName);

              return (
                <article
                  key={job.id}
                  className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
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
                              เลือกช่างแล้ว: {job.selectedTechnicianName}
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

                      <h3 className="mt-1.5 text-base font-bold text-slate-900">{job.title}</h3>
                      <p className="mt-1 text-sm text-gray-600">
                        งบประมาณ{' '}
                        <span className="font-bold text-blue-900 tabular-nums">
                          {formatThaiCurrency(job.budget)}
                        </span>
                        <span className="mx-2 text-gray-300" aria-hidden="true">
                          ·
                        </span>
                        ผู้สมัคร{' '}
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {appCount} ราย
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3 lg:shrink-0 lg:border-t-0 lg:pt-0">
                      {onViewJobApplicants && (
                        <button
                          type="button"
                          onClick={() => onViewJobApplicants(job)}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
                        >
                          <Users className="h-3.5 w-3.5" />
                          ดูผู้สมัคร ({appCount})
                        </button>
                      )}
                      {onEditJob && (
                        <button
                          type="button"
                          onClick={() => onEditJob(job)}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          แก้ไข
                        </button>
                      )}
                      {onToggleJobStatus && (
                        <button
                          type="button"
                          onClick={() => onToggleJobStatus(job.id)}
                          className="whitespace-nowrap rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                        >
                          {isOpen ? 'ปิดรับสมัคร' : 'เปิดรับอีกครั้ง'}
                        </button>
                      )}
                      {onDeleteJob && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteJob(job)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          ลบ
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Latest Customer Job Posts */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 border-b border-gray-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">ประกาศหาช่างล่าสุดจากลูกค้า</h2>
            <p className="mt-1 text-sm text-gray-600">
              รายการงานที่เปิดรับสมัครอยู่ ช่างและทีมช่างสามารถสลับไปหน้าช่างเพื่อกดสมัครรับงานได้ทันที
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPostJob}
            className="inline-flex items-center gap-1.5 self-start rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            โพสต์งานใหม่
          </button>
        </div>

        {openJobs.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-gray-200/80 bg-white px-6 py-12 text-center shadow-xs">
            <p className="text-sm text-gray-600">ยังไม่มีประกาศหาช่างที่เปิดรับสมัครในขณะนี้</p>
          </div>
        ) : (
          <div className="mt-6 divide-y divide-gray-200/80 overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-xs">
            {openJobs.map((job) => {
              const appCount = applicantCountByJob[job.id] || 0;
              const canManageJob = Boolean(
                isAdmin || (currentUserUid && job.customerUid === currentUserUid)
              );
              const prefLabel =
                job.preferredType === 'team'
                  ? 'ต้องการทีมช่าง'
                  : job.preferredType === 'individual'
                  ? 'ต้องการช่างคนเดียว'
                  : 'ไม่จำกัดประเภทช่าง';

              return (
                <div
                  key={job.id}
                  className="flex flex-col justify-between gap-4 p-5 transition-colors hover:bg-gray-50/70 md:flex-row md:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-gray-500">
                      <span className="font-semibold text-sky-700">
                        {CATEGORY_MAP[job.category].label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{prefLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{job.province}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatThaiDate(job.createdAt)}</span>
                    </div>

                    <h3 className="mt-1.5 text-base font-bold text-slate-900">{job.title}</h3>
                    <p className="mt-1 line-clamp-2 text-sm text-gray-600">{job.description}</p>
                    <p className="mt-2 text-xs text-gray-500">
                      ผู้ประกาศ: {job.customerName}
                      <span aria-hidden="true" className="mx-2">
                        ·
                      </span>
                      {canManageJob && onViewJobApplicants ? (
                        <button
                          type="button"
                          onClick={() => onViewJobApplicants(job)}
                          className="font-semibold text-sky-700 underline-offset-2 hover:underline tabular-nums"
                        >
                          มีช่างสมัครแล้ว {appCount} ราย (คลิกดู)
                        </button>
                      ) : (
                        <span className="tabular-nums">มีช่างสมัครแล้ว {appCount} ราย</span>
                      )}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-row items-center justify-between gap-4 border-t border-gray-100 pt-3 md:flex-col md:items-end md:border-t-0 md:pt-0">
                    <div className="text-left md:text-right">
                      <p className="text-xs text-gray-500">งบประมาณโดยประมาณ</p>
                      <p className="text-lg font-bold text-blue-900 tabular-nums">
                        {formatThaiCurrency(job.budget)}
                      </p>
                    </div>
                    {canManageJob && onViewJobApplicants ? (
                      <button
                        type="button"
                        onClick={() => onViewJobApplicants(job)}
                        className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
                      >
                        จัดการผู้สมัคร ({appCount})
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onGoToApplyJobs}
                        className="rounded-lg border border-blue-900 px-4 py-2 text-sm font-semibold text-blue-900 transition-colors hover:bg-blue-900 hover:text-white whitespace-nowrap"
                      >
                        สมัครรับงานนี้
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Upcoming Trade Categories (Coming Soon) */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-1.5 border-b border-gray-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">สายงานที่กำลังจะเปิดรับเร็วๆ นี้</h2>
            <p className="mt-1 text-sm text-gray-600">
              เตรียมขยายบริการให้ครอบคลุมงานอาคารและบ้านพักอาศัยครบวงจรในเร็วๆ นี้
            </p>
          </div>
          <span className="text-xs font-semibold text-sky-700 tabular-nums">
            เร็วๆ นี้ {UPCOMING_CATEGORIES.length} สายงาน
          </span>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
          {UPCOMING_CATEGORIES.map((item) => {
            const Icon =
              item.id === 'plumbing'
                ? Droplets
                : item.id === 'painting'
                ? Paintbrush
                : item.id === 'glass'
                ? Square
                : item.id === 'welding'
                ? Flame
                : item.id === 'structure'
                ? Building2
                : item.id === 'masonry'
                ? Layers
                : item.id === 'furniture'
                ? Sofa
                : Hammer;

            return (
              <div
                key={item.id}
                className="flex flex-col rounded-2xl border border-dashed border-gray-300 bg-white/80 p-4 transition-colors hover:border-sky-300 hover:bg-sky-50/30"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-blue-900">
                    <Icon className="h-4 w-4" strokeWidth={2} />
                  </div>
                  <span className="text-[11px] font-semibold text-amber-700 whitespace-nowrap">
                    เร็วๆ นี้
                  </span>
                </div>
                <h3 className="mt-3 text-sm font-bold text-slate-900">{item.label}</h3>
                <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-gray-500">
                  {item.subtitle}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Confirm Delete Own Job Modal */}
      {confirmDeleteJob && onDeleteJob && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmDeleteJob(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">ยืนยันการลบประกาศงาน</h3>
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
                ยืนยันลบประกาศ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
