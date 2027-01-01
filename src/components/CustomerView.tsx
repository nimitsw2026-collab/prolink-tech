import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  MapPin,
  Plus,
  RotateCcw,
  Search,
  Star,
  User,
  Users,
} from 'lucide-react';
import { CATEGORIES, CATEGORY_MAP, IMAGE_ASSETS } from '../data/seed';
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
  onSelectCategory: (cat: 'all' | TradeCategory) => void;
  onOpenPostJob: () => void;
  onViewTechnician: (tech: TechnicianProfile) => void;
  onGoToApplyJobs: () => void;
}

export function CustomerView({
  technicians,
  jobs,
  applications,
  selectedCategory,
  onSelectCategory,
  onOpenPostJob,
  onViewTechnician,
  onGoToApplyJobs,
}: CustomerViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [selectedType, setSelectedType] = useState<'all' | TechnicianType>('all');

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
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="text-sm font-medium text-sky-300">
                5 สายงานหลัก: เน็ตเวิร์ค · กล้องวงจรปิด · คอมพิวเตอร์ · Access Control · ไฟฟ้า
              </p>
              <h1 className="mt-3 text-balance text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
                รวมช่างมืออาชีพและทีมช่าง ครบจบในที่เดียว
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-blue-100">
                ค้นหาช่างผู้เชี่ยวชาญรายบุคคลหรือทีมช่างขนาด 2-10 คน พร้อมดูตัวอย่างผลงานและติดต่อโดยตรง หรือลงประกาศงานเพื่อให้ช่างเสนอรับงานได้ทันที
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenPostJob}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-sky-400 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.5} />
                  โพสต์ประกาศหาช่าง
                </button>
                <a
                  href="#technician-directory"
                  className="inline-flex items-center gap-2 rounded-lg border border-blue-400/50 bg-blue-800/50 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
                >
                  ดูรายชื่อช่างทั้งหมด
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative h-64 overflow-hidden rounded-xl border border-blue-700/60 bg-blue-950 lg:h-full lg:min-h-[300px]">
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
        <div className="-mt-6 rounded-xl border border-gray-200 bg-white p-4 shadow-md sm:p-5">
          <form onSubmit={handleSearch} className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="ค้นหาทักษะ งานที่ต้องการ หรือจังหวัด/พื้นที่..."
                aria-label="ค้นหาทักษะหรือพื้นที่"
                className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-3.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={selectedCategory}
                onChange={(e) => onSelectCategory(e.target.value as 'all' | TradeCategory)}
                aria-label="เลือกหมวดหมู่ช่าง"
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
              >
                <option value="all">ทุกหมวดหมู่ช่าง (5 สายงาน)</option>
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
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
              >
                <option value="all">ทุกประเภท</option>
                <option value="individual">ช่างคนเดียว</option>
                <option value="team">ทีมช่าง 2-10 คน</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
              >
                ค้นหา
              </button>
            </div>
          </form>

          {/* Interactive category quick filters */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3.5">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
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
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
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
        className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8"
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
          <div className="mt-8 rounded-xl border border-gray-200 bg-white px-6 py-14 text-center">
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
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                แสดงช่างทั้งหมด
              </button>
              <button
                type="button"
                onClick={onOpenPostJob}
                className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                + โพสต์ประกาศหาช่าง
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredTechnicians.map((tech) => {
              const isTeam = tech.type === 'team';
              const coverPortfolio = tech.portfolio[0];
              const fallbackImage = CATEGORY_MAP[tech.categories[0]]?.sampleImage || IMAGE_ASSETS.heroTeam;

              return (
                <article
                  key={tech.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white transition-shadow hover:shadow-md"
                >
                  {/* Portfolio thumbnail */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-gray-100">
                    <SmartImage
                      src={coverPortfolio?.imageUrl || fallbackImage}
                      alt={coverPortfolio?.title || tech.name}
                      fallbackLabel={tech.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    {/* Unboxed clean kicker line clearly distinguishing Individual vs Team */}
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

                    <div className="mt-2 flex items-center gap-2.5">
                      {tech.avatarUrl ? (
                        <SmartImage
                          src={tech.avatarUrl}
                          alt={`รูปโปรไฟล์ ${tech.name}`}
                          fallbackLabel={tech.name.charAt(0)}
                          className="h-9 w-9 shrink-0 rounded-full border border-gray-200 object-cover"
                        />
                      ) : (
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-900/10 text-sm font-bold text-blue-900"
                          aria-hidden="true"
                        >
                          {tech.name.trim().charAt(0)}
                        </div>
                      )}
                      <h3 className="text-lg font-bold leading-snug text-slate-900 line-clamp-1">
                        {tech.name}
                      </h3>
                    </div>

                    <p className="mt-1.5 text-xs font-medium text-sky-800">
                      {tech.categories.map((cat) => CATEGORY_MAP[cat].shortLabel).join(' · ')}
                    </p>

                    <div className="mt-3 space-y-1.5 text-sm text-gray-600">
                      <p className="flex items-start gap-2">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                        <span className="line-clamp-1">{tech.serviceArea}</span>
                      </p>
                      <p className="flex items-start gap-2">
                        <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                        <span className="line-clamp-1">
                          {coverPortfolio?.title || `ประสบการณ์ทำงาน ${tech.experienceYears} ปี`}
                        </span>
                      </p>
                    </div>

                    <div className="mt-auto pt-5">
                      <button
                        type="button"
                        onClick={() => onViewTechnician(tech)}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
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
          <div className="mt-6 rounded-xl border border-gray-200 bg-white px-6 py-12 text-center">
            <p className="text-sm text-gray-600">ยังไม่มีประกาศหาช่างที่เปิดรับสมัครในขณะนี้</p>
          </div>
        ) : (
          <div className="mt-6 divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white">
            {openJobs.map((job) => {
              const appCount = applicantCountByJob[job.id] || 0;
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
                      <span className="tabular-nums">มีช่างสมัครแล้ว {appCount} ราย</span>
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-row items-center justify-between gap-4 border-t border-gray-100 pt-3 md:flex-col md:items-end md:border-t-0 md:pt-0">
                    <div className="text-left md:text-right">
                      <p className="text-xs text-gray-500">งบประมาณโดยประมาณ</p>
                      <p className="text-lg font-bold text-blue-900 tabular-nums">
                        {formatThaiCurrency(job.budget)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onGoToApplyJobs}
                      className="rounded-lg border border-blue-900 px-4 py-2 text-sm font-semibold text-blue-900 transition-colors hover:bg-blue-900 hover:text-white whitespace-nowrap"
                    >
                      สมัครรับงานนี้
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
