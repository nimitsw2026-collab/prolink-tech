import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Droplets,
  Eye,
  Flame,
  Hammer,
  Layers,
  LocateFixed,
  Lock,
  MapPin,
  MessageSquare,
  Paintbrush,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sofa,
  Square,
  Star,
  Trash2,
  Unlock,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  MAIN_CATEGORIES,
  MainCategoryId,
  REGION_ZONES,
  RegionZoneId,
  getMainCategoryForTrade,
  getVerifiedQuotaForArea,
  matchesTechnicianArea,
} from '../data/filterData';
import { getPrimaryCategory, getSecondaryCategories } from '../utils/kyc';
import { CATEGORIES, CATEGORY_MAP, IMAGE_ASSETS, UPCOMING_CATEGORIES } from '../data/seed';
import {
  computeRatingSummary,
  getCustomerLevelInfo,
  getTechnicianLevelMeta,
} from '../data/levels';
import {
  ChatRoom,
  EscrowPayment,
  GeoPoint,
  JobApplication,
  JobPost,
  MilestoneRecord,
  Review,
  TechnicianProfile,
  TradeCategory,
} from '../types';
import { getCustomerSupportRoomId, getJobChatRoomId } from '../utils/chat';
import { ESCROW_STATUS_META } from '../utils/escrow';
import { getMilestoneSummaryLabel } from '../utils/milestones';
import {
  CUSTOMER_RADIUS_FILTER_OPTIONS,
  coversNationwide,
  formatDistanceKm,
  haversineDistanceKm,
  requestCurrentLocation,
  resolveTechnicianLocation,
} from '../utils/location';
import { formatThaiCurrency, formatThaiDate } from '../utils/storage';
import { CustomSelect } from './CustomSelect';
import { SmartImage } from './SmartImage';

interface CustomerViewProps {
  technicians: TechnicianProfile[];
  jobs: JobPost[];
  applications: JobApplication[];
  reviews?: Review[];
  selectedCategory: 'all' | TradeCategory;
  currentUserUid?: string;
  isAdmin?: boolean;
  customerLocation?: GeoPoint | null;
  onChangeCustomerLocation?: (loc: GeoPoint | null) => void;
  onSelectCategory: (cat: 'all' | TradeCategory) => void;
  onOpenPostJob: () => void;
  onViewTechnician: (tech: TechnicianProfile) => void;
  onGoToApplyJobs: () => void;
  onViewJobApplicants?: (job: JobPost) => void;
  onEditJob?: (job: JobPost) => void;
  onToggleJobStatus?: (jobId: string) => void;
  onDeleteJob?: (jobId: string) => void;
  onOpenReviewTechnician?: (job: JobPost) => void;
  escrowPayments?: EscrowPayment[];
  onOpenEscrow?: (job: JobPost) => void;
  milestones?: MilestoneRecord[];
  onOpenMilestone?: (job: JobPost) => void;
  chatRooms?: ChatRoom[];
  onOpenJobChat?: (job: JobPost) => void;
  onOpenSupportChat?: (draftText?: string) => void;
  totalViews?: number | null;
  onTrackSearch?: (params: {
    category: 'all' | TradeCategory;
    zone: '' | RegionZoneId;
    hasKeyword: boolean;
  }) => void;
  onTrackNearbyClick?: () => void;
}

export function CustomerView({
  technicians,
  jobs,
  applications,
  reviews = [],
  selectedCategory,
  currentUserUid,
  isAdmin = false,
  customerLocation = null,
  onChangeCustomerLocation,
  onSelectCategory,
  onOpenPostJob,
  onViewTechnician,
  onGoToApplyJobs,
  onViewJobApplicants,
  onEditJob,
  onToggleJobStatus,
  onDeleteJob,
  onOpenReviewTechnician,
  escrowPayments = [],
  onOpenEscrow,
  milestones = [],
  onOpenMilestone,
  chatRooms = [],
  onOpenJobChat,
  onOpenSupportChat,
  totalViews = null,
  onTrackSearch,
  onTrackNearbyClick,
}: CustomerViewProps) {
  const supportUnreadCount = useMemo(() => {
    if (!currentUserUid) return 0;
    const roomId = getCustomerSupportRoomId(currentUserUid);
    return chatRooms.find((r) => r.id === roomId)?.unreadByCustomer || 0;
  }, [chatRooms, currentUserUid]);
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [selectedMainCategory, setSelectedMainCategory] = useState<'all' | MainCategoryId>('all');
  const [selectedZone, setSelectedZone] = useState<'' | RegionZoneId>('');
  const [selectedProvince, setSelectedProvince] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const [nearbyError, setNearbyError] = useState('');
  const [maxDistanceFilterKm, setMaxDistanceFilterKm] = useState<number>(0);
  const [onlyWithinTechRadius, setOnlyWithinTechRadius] = useState(false);
  const [confirmDeleteJob, setConfirmDeleteJob] = useState<JobPost | null>(null);

  const techRatingById = useMemo(() => {
    const grouped: Record<string, Review[]> = {};
    reviews.forEach((r) => {
      if (r.direction === 'customer_to_tech' && r.targetTechnicianId) {
        if (!grouped[r.targetTechnicianId]) grouped[r.targetTechnicianId] = [];
        grouped[r.targetTechnicianId].push(r);
      }
    });
    const map: Record<string, { average: number; count: number }> = {};
    Object.entries(grouped).forEach(([techId, list]) => {
      const summary = computeRatingSummary(list);
      map[techId] = { average: summary.average, count: summary.count };
    });
    return map;
  }, [reviews]);

  const myCustomerLevelInfo = useMemo(() => {
    const mine = currentUserUid
      ? reviews.filter(
          (r) => r.direction === 'tech_to_customer' && r.targetCustomerUid === currentUserUid
        )
      : [];
    return getCustomerLevelInfo(mine);
  }, [reviews, currentUserUid]);

  const reviewByJobId = useMemo(() => {
    const map: Record<string, Review> = {};
    reviews.forEach((r) => {
      if (r.direction === 'customer_to_tech') {
        map[r.jobId] = r;
      }
    });
    return map;
  }, [reviews]);

  // Sync parent main category when a sub-category is chosen from outside (e.g. Footer)
  useEffect(() => {
    if (selectedCategory === 'all') return;
    const parentId = getMainCategoryForTrade(selectedCategory);
    setSelectedMainCategory((curr) => (curr === 'all' || curr === parentId ? parentId : parentId));
  }, [selectedCategory]);

  const activeMainGroup = useMemo(
    () => MAIN_CATEGORIES.find((group) => group.id === selectedMainCategory) || null,
    [selectedMainCategory]
  );

  const visibleSubCategories = useMemo(() => {
    if (!activeMainGroup) return CATEGORIES;
    return activeMainGroup.subCategories.map((id) => CATEGORY_MAP[id]);
  }, [activeMainGroup]);

  const activeZone = useMemo(
    () => REGION_ZONES.find((z) => z.id === selectedZone) || null,
    [selectedZone]
  );

  const availableProvinces = useMemo(
    () => (activeZone ? activeZone.provinces : []),
    [activeZone]
  );

  const activeProvinceObj = useMemo(
    () => availableProvinces.find((p) => p.name === selectedProvince) || null,
    [availableProvinces, selectedProvince]
  );

  const availableDistricts = useMemo(
    () => (activeProvinceObj ? activeProvinceObj.districts : []),
    [activeProvinceObj]
  );

  const activeQuotaInfo = useMemo(() => {
    if (!selectedZone || !selectedProvince || !selectedDistrict) return null;
    return getVerifiedQuotaForArea(
      technicians,
      selectedZone,
      selectedProvince,
      selectedDistrict,
      selectedCategory
    );
  }, [technicians, selectedZone, selectedProvince, selectedDistrict, selectedCategory]);

  const hasActiveFilters = Boolean(
    appliedQuery ||
      searchInput.trim() ||
      selectedMainCategory !== 'all' ||
      selectedCategory !== 'all' ||
      selectedZone ||
      selectedProvince ||
      selectedDistrict ||
      customerLocation
  );

  const approvedTechnicians = useMemo(
    () => technicians.filter((t) => t.status === 'approved'),
    [technicians]
  );

  const filteredTechnicians = useMemo(() => {
    const q = appliedQuery.trim().toLowerCase();
    return approvedTechnicians
      .map((tech) => {
        const techLoc = customerLocation ? resolveTechnicianLocation(tech) : null;
        const distanceKm =
          customerLocation && techLoc ? haversineDistanceKm(customerLocation, techLoc.point) : null;
        const isNationwide = coversNationwide(tech);
        const isWithinServiceRadius =
          distanceKm === null
            ? true
            : isNationwide ||
              (typeof tech.serviceRadiusKm === 'number' && tech.serviceRadiusKm > 0
                ? distanceKm <= tech.serviceRadiusKm
                : distanceKm <= 50);

        return {
          tech,
          distanceKm,
          isDistanceApprox: techLoc?.isApproximate ?? false,
          isNationwide,
          isWithinServiceRadius,
        };
      })
      .filter(({ tech, distanceKm, isNationwide, isWithinServiceRadius }) => {
        if (selectedCategory !== 'all') {
          if (!tech.categories.includes(selectedCategory)) return false;
        } else if (activeMainGroup) {
          const matchesGroup = tech.categories.some((c) =>
            activeMainGroup.subCategories.includes(c)
          );
          if (!matchesGroup) return false;
        }

        if (selectedZone) {
          if (!matchesTechnicianArea(tech, selectedZone, selectedProvince, selectedDistrict)) {
            return false;
          }
        }

        if (customerLocation) {
          if (maxDistanceFilterKm > 0 && !isNationwide) {
            if (distanceKm === null || distanceKm > maxDistanceFilterKm) {
              return false;
            }
          }
          if (onlyWithinTechRadius && !isWithinServiceRadius) {
            return false;
          }
        }

        if (q) {
          const categoryNames = tech.categories.map((c) => CATEGORY_MAP[c].label).join(' ');
          const portfolioText = (tech.portfolio || [])
            .map((p) => `${p.title} ${p.description}`)
            .join(' ');
          const haystack =
            `${tech.name} ${tech.serviceArea} ${tech.bio} ${categoryNames} ${portfolioText}`.toLowerCase();
          return haystack.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (selectedDistrict) {
          const aExact = a.tech.baseDistrict === selectedDistrict && a.tech.baseProvince === selectedProvince;
          const bExact = b.tech.baseDistrict === selectedDistrict && b.tech.baseProvince === selectedProvince;
          if (aExact !== bExact) return aExact ? -1 : 1;
        }
        if (customerLocation) {
          // 1. Prioritize technicians within their stated service radius (or nationwide)
          if (a.isWithinServiceRadius !== b.isWithinServiceRadius) {
            return a.isWithinServiceRadius ? -1 : 1;
          }
          // 2. Sort by nearest distance
          if (a.distanceKm !== null && b.distanceKm !== null) {
            const diff = a.distanceKm - b.distanceKm;
            if (Math.abs(diff) > 1.5) return diff;
          } else if (a.distanceKm !== null || b.distanceKm !== null) {
            return a.distanceKm !== null ? -1 : 1;
          }
        }
        // Tie-breaker: featured profiles first
        return Number(b.tech.featured) - Number(a.tech.featured);
      });
  }, [
    approvedTechnicians,
    selectedCategory,
    activeMainGroup,
    selectedZone,
    selectedProvince,
    selectedDistrict,
    appliedQuery,
    customerLocation,
    maxDistanceFilterKm,
    onlyWithinTechRadius,
  ]);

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

  const handleSelectMainCategory = (mainId: MainCategoryId) => {
    if (selectedMainCategory === mainId) {
      setSelectedMainCategory('all');
      onSelectCategory('all');
    } else {
      setSelectedMainCategory(mainId);
      onSelectCategory('all');
    }
  };

  const handleZoneChange = (zoneId: '' | RegionZoneId) => {
    setSelectedZone(zoneId);
    setSelectedProvince('');
    setSelectedDistrict('');
  };

  const handleProvinceChange = (provinceName: string) => {
    setSelectedProvince(provinceName);
    setSelectedDistrict('');
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedQuery(searchInput);
    onTrackSearch?.({
      category: selectedCategory,
      zone: selectedZone,
      hasKeyword: Boolean(searchInput.trim()),
    });
  };

  const handleFindNearby = async () => {
    onTrackNearbyClick?.();
    setNearbyError('');
    setIsLocating(true);
    try {
      const point = await requestCurrentLocation();
      onChangeCustomerLocation?.(point);
      window.setTimeout(() => {
        const el = document.getElementById('technician-directory');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    } catch (err) {
      setNearbyError(err instanceof Error ? err.message : 'ไม่สามารถระบุตำแหน่งได้');
    } finally {
      setIsLocating(false);
    }
  };

  const handleClearNearby = () => {
    onChangeCustomerLocation?.(null);
    setMaxDistanceFilterKm(0);
    setOnlyWithinTechRadius(false);
    setNearbyError('');
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedQuery('');
    setSelectedMainCategory('all');
    onSelectCategory('all');
    setSelectedZone('');
    setSelectedProvince('');
    setSelectedDistrict('');
    handleClearNearby();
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

      {/* Cascading Search & Area Quota Filter Panel */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="-mt-6 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-md shadow-slate-900/5 sm:p-6">
          {/* Top Header, Nearby Button & Clear Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-gray-100 pb-3.5">
            <p className="text-sm font-bold text-slate-900">ค้นหาช่างและตรวจสอบโควตาพื้นที่</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleFindNearby}
                disabled={isLocating}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  customerLocation
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-sky-50 text-[#1E3A8A] ring-1 ring-sky-200 hover:bg-sky-100'
                } disabled:opacity-60`}
              >
                <LocateFixed className="h-3.5 w-3.5 shrink-0" />
                {isLocating
                  ? 'กำลังหาพิกัด...'
                  : customerLocation
                  ? 'อัปเดตตำแหน่งใกล้ฉัน'
                  : 'หาช่างใกล้ฉัน'}
              </button>
              <button
                type="button"
                onClick={handleResetFilters}
                disabled={!hasActiveFilters}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  hasActiveFilters
                    ? 'text-sky-700 hover:bg-sky-50 hover:text-sky-800'
                    : 'cursor-default text-gray-400'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                ล้างตัวกรอง
              </button>
            </div>
          </div>

          {/* Active Nearby Location Control Strip */}
          {nearbyError && (
            <div className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <span>{nearbyError}</span>
              <button
                type="button"
                onClick={() => setNearbyError('')}
                aria-label="ปิดข้อความแจ้งเตือนตำแหน่ง"
                className="shrink-0 text-amber-700 hover:text-amber-950"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {customerLocation && (
            <div className="mt-3 flex flex-col gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-950 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  กำลังแนะนำช่างใกล้คุณ
                  {customerLocation.label ? ` (${customerLocation.label})` : ''}
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-gray-700">
                  <input
                    type="checkbox"
                    checked={onlyWithinTechRadius}
                    onChange={(e) => setOnlyWithinTechRadius(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>เฉพาะช่างที่อยู่ในรัศมีรับงาน</span>
                </label>
              </div>
              <div className="flex items-center gap-2">
                <CustomSelect
                  ariaLabel="กรองระยะทางสูงสุด"
                  sheetTitle="ระยะทางสูงสุดจากตำแหน่งคุณ"
                  value={String(maxDistanceFilterKm)}
                  onChange={(val) => setMaxDistanceFilterKm(Number(val))}
                  options={CUSTOMER_RADIUS_FILTER_OPTIONS.map((opt) => ({
                    value: String(opt.value),
                    label: opt.label,
                  }))}
                  className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-800 focus:border-emerald-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleClearNearby}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50"
                >
                  <X className="h-3 w-3" />
                  ปิด GPS
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSearch} className="mt-4 space-y-4">
            {/* Level 1 & 2: Main Category Pill Tabs + Dynamic Sub-category Chips */}
            <div className="space-y-3">
              <div
                role="tablist"
                aria-label="กลุ่มงานหลัก"
                className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-0.5 scrollbar-none sm:flex-wrap"
              >
                {MAIN_CATEGORIES.map((group) => {
                  const isActive = selectedMainCategory === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => handleSelectMainCategory(group.id)}
                      className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                        isActive
                          ? 'bg-[#1E3A8A] text-white shadow-xs'
                          : 'border border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {group.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-0.5 scrollbar-none sm:flex-wrap">
                <span className="shrink-0 text-xs font-medium text-gray-500">สายงานย่อย:</span>
                <button
                  type="button"
                  onClick={() => onSelectCategory('all')}
                  className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    selectedCategory === 'all'
                      ? 'bg-sky-50 font-semibold text-[#1E3A8A] ring-1 ring-sky-200'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {activeMainGroup ? 'ทั้งหมดในกลุ่มนี้' : 'ทุกสายงาน'}
                </button>
                {visibleSubCategories.map((cat) => {
                  const isSelected = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat.id);
                        setSelectedMainCategory(getMainCategoryForTrade(cat.id));
                      }}
                      className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        isSelected
                          ? 'bg-sky-600 font-semibold text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {cat.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Level 1-3: Cascading Area Filters with Simulated Quota */}
            <div className="grid grid-cols-1 gap-3 border-t border-gray-100 pt-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="filter-zone"
                  className="mb-1 block text-xs font-medium text-gray-600"
                >
                  1. ภาค / โซน
                </label>
                <CustomSelect
                  id="filter-zone"
                  sheetTitle="เลือกภาค / โซน"
                  value={selectedZone}
                  placeholder="ทุกภาค / โซน"
                  onChange={(val) => handleZoneChange(val as '' | RegionZoneId)}
                  options={[
                    { value: '', label: 'ทุกภาค / โซน' },
                    ...REGION_ZONES.map((zone) => ({
                      value: zone.id,
                      label: zone.label,
                      sublabel: `โควตา ${zone.maxQuota} คน/สายงาน`,
                    })),
                  ]}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-province"
                  className="mb-1 block text-xs font-medium text-gray-600"
                >
                  2. จังหวัด
                </label>
                <CustomSelect
                  id="filter-province"
                  sheetTitle="เลือกจังหวัด"
                  value={selectedProvince}
                  disabled={!selectedZone}
                  placeholder={selectedZone ? 'ทุกจังหวัดในโซนนี้' : 'กรุณาเลือกภาค/โซนก่อน'}
                  onChange={(val) => handleProvinceChange(val)}
                  options={[
                    {
                      value: '',
                      label: selectedZone ? 'ทุกจังหวัดในโซนนี้' : 'กรุณาเลือกภาค/โซนก่อน',
                    },
                    ...availableProvinces.map((prov) => ({
                      value: prov.name,
                      label: prov.name,
                    })),
                  ]}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-district"
                  className="mb-1 block text-xs font-medium text-gray-600"
                >
                  3. เขต / อำเภอ
                </label>
                <CustomSelect
                  id="filter-district"
                  sheetTitle="เลือกเขต / อำเภอ"
                  value={selectedDistrict}
                  disabled={!selectedProvince}
                  placeholder={selectedProvince ? 'ทุกเขต/อำเภอ' : 'กรุณาเลือกจังหวัดก่อน'}
                  onChange={(val) => setSelectedDistrict(val)}
                  options={[
                    {
                      value: '',
                      label: selectedProvince ? 'ทุกเขต/อำเภอ' : 'กรุณาเลือกจังหวัดก่อน',
                    },
                    ...availableDistricts.map((dist) => {
                      const q = selectedZone
                        ? getVerifiedQuotaForArea(
                            technicians,
                            selectedZone,
                            selectedProvince,
                            dist,
                            selectedCategory
                          )
                        : null;
                      return {
                        value: dist,
                        label: dist,
                        sublabel: q ? `${q.used}/${q.max} คน` : undefined,
                      };
                    }),
                  ]}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400"
                />
              </div>
            </div>

            {/* Subtle inline area quota indicator */}
            {activeZone && selectedProvince && selectedDistrict && activeQuotaInfo && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gray-50 px-3.5 py-2 text-xs text-gray-700">
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#1E3A8A]" />
                  <span className="truncate">
                    โควตาพื้นที่ <strong className="font-semibold text-slate-900">{selectedDistrict}</strong>
                    {selectedCategory !== 'all'
                      ? ` · ${CATEGORY_MAP[selectedCategory].shortLabel}`
                      : activeMainGroup
                      ? ` · ${activeMainGroup.label}`
                      : ''}
                  </span>
                </span>
                <span
                  className={`shrink-0 font-semibold tabular-nums ${
                    activeQuotaInfo.isFull ? 'text-red-700' : 'text-emerald-700'
                  }`}
                >
                  {activeQuotaInfo.used}/{activeQuotaInfo.max} คน{' '}
                  {activeQuotaInfo.isFull
                    ? '(โควตาเต็มแล้ว)'
                    : `(ว่างอีก ${activeQuotaInfo.available} ที่)`}
                </span>
              </div>
            )}

            {/* Free-text Search Input & Submit Button */}
            <div className="flex flex-col gap-2.5 border-t border-gray-100 pt-4 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="ค้นหาชื่อช่าง, ทักษะ หรือยี่ห้ออุปกรณ์..."
                  aria-label="ค้นหาชื่อช่าง ทักษะ หรือยี่ห้ออุปกรณ์"
                  className="w-full rounded-xl border border-gray-200 bg-gray-50/70 py-2.5 pl-10 pr-3.5 text-sm text-gray-900 placeholder:text-gray-400 transition-colors focus:border-sky-600 focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#1E3A8A] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 sm:min-w-[132px]"
              >
                <Search className="h-4 w-4 shrink-0" />
                ค้นหา
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Recommended Technicians Directory */}
      <section
        id="technician-directory"
        className="mx-auto max-w-7xl scroll-mt-16 px-4 pt-12 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col gap-2 border-b border-gray-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              {customerLocation ? 'ช่างและทีมช่างใกล้คุณ' : 'ช่างและทีมช่างแนะนำ'}
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              {customerLocation
                ? 'เรียงลำดับช่างที่อยู่ในรัศมีบริการและใกล้ตำแหน่งของคุณที่สุดก่อน (ระยะทางโดยประมาณ)'
                : 'แสดงผลเฉพาะโปรไฟล์ที่ผ่านการอนุมัติแล้ว เรียงลำดับโปรไฟล์แนะนำขึ้นก่อน'}
            </p>
          </div>
          <div className="flex items-center gap-3 text-sm text-gray-600">
            <span className="tabular-nums">พบ {filteredTechnicians.length} โปรไฟล์</span>
            {hasActiveFilters && (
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
            {filteredTechnicians.map(
              ({ tech, distanceKm, isDistanceApprox, isNationwide, isWithinServiceRadius }) => {
                const isTeam = tech.type === 'team';
                const coverPortfolio = tech.portfolio?.[0];
                const fallbackImage =
                  CATEGORY_MAP[tech.categories[0]]?.sampleImage || IMAGE_ASSETS.heroTeam;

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
                    {/* Type, Level & Featured indicator */}
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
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
                        <span
                          className={`shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                            getTechnicianLevelMeta(tech.level).badgeClass
                          }`}
                        >
                          {getTechnicianLevelMeta(tech.level).shortLabel}
                        </span>
                        {techRatingById[tech.id] && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-amber-700 tabular-nums">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {techRatingById[tech.id].average.toFixed(1)}
                            <span className="font-normal text-gray-500">
                              ({techRatingById[tech.id].count})
                            </span>
                          </span>
                        )}
                      </div>

                      {tech.featured && (
                        <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-amber-700">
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
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="truncate text-base font-bold leading-snug text-slate-900">
                            {tech.name}
                          </h3>
                          {tech.kycStatus === 'approved' && (
                            <span
                              title={
                                tech.kycEntityType === 'company'
                                  ? 'Verified Company'
                                  : 'ยืนยันตัวตนแล้ว (Verified)'
                              }
                              className={`inline-flex shrink-0 items-center gap-0.5 rounded border px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                                tech.kycEntityType === 'company'
                                  ? 'border-indigo-200 bg-indigo-50 text-indigo-800'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              }`}
                            >
                              <BadgeCheck className="h-3 w-3 shrink-0" />
                              {tech.kycEntityType === 'company' ? 'Verified Company' : 'Verified'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Primary quota trade + secondary skills */}
                    <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                      {(() => {
                        const primaryCat = getPrimaryCategory(tech);
                        const secondaryCats = getSecondaryCategories(tech);
                        const visibleSecondary = secondaryCats.slice(0, 2);
                        const hiddenCount = secondaryCats.length - visibleSecondary.length;
                        return (
                          <>
                            <span
                              title="สายงานหลัก (นับโควตา 1 สายงาน)"
                              className="rounded-md bg-blue-900/10 px-2.5 py-1 text-xs font-semibold text-blue-900"
                            >
                              {CATEGORY_MAP[primaryCat]?.shortLabel}
                            </span>
                            {visibleSecondary.map((cat) => (
                              <span
                                key={cat}
                                title="ทักษะเสริม (ไม่เบียดโควตาหลัก)"
                                className="rounded-md bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800"
                              >
                                {CATEGORY_MAP[cat]?.shortLabel}
                              </span>
                            ))}
                            {hiddenCount > 0 && (
                              <span className="rounded-md bg-gray-100 px-2 py-1 text-xs font-medium text-gray-600 tabular-nums">
                                +{hiddenCount}
                              </span>
                            )}
                          </>
                        );
                      })()}
                    </div>

                    {/* Service area & distance */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm text-gray-600">
                      <p className="flex min-w-0 items-center gap-1.5">
                        <MapPin className="h-4 w-4 shrink-0 text-gray-400" />
                        <span className="truncate">{tech.serviceArea}</span>
                      </p>
                      {distanceKm !== null && (
                        <span
                          className={`shrink-0 whitespace-nowrap text-xs font-semibold tabular-nums ${
                            isWithinServiceRadius ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {formatDistanceKm(distanceKm, isDistanceApprox)}
                          {isNationwide ? ' · ทั่วประเทศ' : ''}
                        </span>
                      )}
                    </div>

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
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-2xl font-bold text-slate-900">
                  งานที่ฉันประกาศ ({myJobs.length})
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${myCustomerLevelInfo.currentMeta.badgeClass}`}
                >
                  {myCustomerLevelInfo.currentMeta.shortLabel}{' '}
                  {myCustomerLevelInfo.currentMeta.name}
                  {myCustomerLevelInfo.summary.count > 0 && (
                    <span className="ml-1 inline-flex items-center gap-0.5 tabular-nums text-amber-700">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {myCustomerLevelInfo.summary.average.toFixed(1)} (
                      {myCustomerLevelInfo.summary.count})
                    </span>
                  )}
                </span>
              </div>
              <p className="mt-1 text-sm text-gray-600">
                ตรวจสอบรายชื่อช่างที่เข้ามาสมัคร เลือกทีมช่าง แก้ไขรายละเอียด หรือให้คะแนนรีวิวช่างหลังงานเสร็จ
                {myCustomerLevelInfo.nextMeta && (
                  <span className="ml-1 text-gray-500">
                    · เป้าหมาย {myCustomerLevelInfo.nextMeta.shortLabel}:{' '}
                    {myCustomerLevelInfo.nextMeta.criteriaLabel}
                  </span>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              {currentUserUid && onOpenSupportChat && (
                <button
                  type="button"
                  onClick={() => onOpenSupportChat()}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-sm font-semibold text-blue-900 transition-colors hover:bg-blue-100"
                >
                  <MessageSquare className="h-4 w-4" />
                  ติดต่อแอดมิน
                  {supportUnreadCount > 0 && (
                    <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                      {supportUnreadCount > 99 ? '99+' : supportUnreadCount}
                    </span>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={onOpenPostJob}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
              >
                <Plus className="h-4 w-4" />
                โพสต์งานใหม่
              </button>
            </div>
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
                      {hasSelection &&
                        (() => {
                          const escrow = escrowPayments.find((e) => e.jobId === job.id);
                          if (!escrow) return null;
                          const meta = ESCROW_STATUS_META[escrow.status];
                          return (
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                              <span
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-semibold ${meta.badgeClass}`}
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                {meta.shortLabel}
                              </span>
                              <span className="text-gray-500 tabular-nums">
                                70% ({formatThaiCurrency(escrow.firstTrancheAmount)}) / 30% (
                                {formatThaiCurrency(escrow.secondTrancheAmount)})
                              </span>
                            </div>
                          );
                        })()}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3 lg:shrink-0 lg:border-t-0 lg:pt-0">
                      {hasSelection && onOpenMilestone && (() => {
                        const milestone = milestones.find((m) => m.jobId === job.id);
                        const summary = milestone ? getMilestoneSummaryLabel(milestone) : null;
                        return (
                          <button
                            type="button"
                            onClick={() => onOpenMilestone(job)}
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                              milestone &&
                              (milestone.stage2.status === 'pending_slip' ||
                                milestone.stage3.status === 'pending_slip')
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                : 'border border-blue-900 bg-blue-50 text-blue-900 hover:bg-blue-100'
                            }`}
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {summary ? summary.shortLabel : 'ติดตามงาน 30/40/30'}
                          </button>
                        );
                      })()}
                      {hasSelection && onOpenJobChat && (() => {
                        const unread =
                          chatRooms.find((r) => r.id === getJobChatRoomId(job.id))
                            ?.unreadByCustomer || 0;
                        return (
                          <button
                            type="button"
                            onClick={() => onOpenJobChat(job)}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 transition-colors hover:bg-sky-100"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            แชตกับช่าง
                            {unread > 0 && (
                              <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                                {unread > 99 ? '99+' : unread}
                              </span>
                            )}
                          </button>
                        );
                      })()}
                      {hasSelection && onOpenEscrow && (() => {
                        const escrow = escrowPayments.find((e) => e.jobId === job.id);
                        if (!escrow) return null;
                        return (
                          <button
                            type="button"
                            onClick={() => onOpenEscrow(job)}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            พักเงินเดิม
                          </button>
                        );
                      })()}
                      {hasSelection &&
                        (reviewByJobId[job.id] ? (
                          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 tabular-nums">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            รีวิวแล้ว {reviewByJobId[job.id].rating}/5
                          </span>
                        ) : (() => {
                          const milestone = milestones.find((m) => m.jobId === job.id);
                          const escrow = escrowPayments.find((e) => e.jobId === job.id);
                          const reviewUnlocked =
                            milestone?.overallStatus === 'completed' ||
                            milestone?.stage3.status === 'closed' ||
                            escrow?.status === 'completed';
                          if (!onOpenReviewTechnician || !job.selectedTechnicianId) return null;
                          if (!reviewUnlocked) {
                            return (
                              <span
                                title="เปิดสิทธิ์ให้คะแนนเมื่อจบงวดที่ 3 และแอดมินกดปิดงานแล้ว"
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-[11px] font-medium text-gray-500"
                              >
                                รีวิวได้หลังปิดงวด 3
                              </span>
                            );
                          }
                          return (
                            <button
                              type="button"
                              onClick={() => onOpenReviewTechnician(job)}
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-600"
                            >
                              <Star className="h-3.5 w-3.5 fill-white" />
                              ให้คะแนนช่าง
                            </button>
                          );
                        })())}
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
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {currentUserUid && myJobs.length === 0 && onOpenSupportChat && (
              <button
                type="button"
                onClick={() => onOpenSupportChat()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-sm font-semibold text-blue-900 transition-colors hover:bg-blue-100"
              >
                <MessageSquare className="h-4 w-4" />
                ติดต่อแอดมิน
                {supportUnreadCount > 0 && (
                  <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                    {supportUnreadCount > 99 ? '99+' : supportUnreadCount}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenPostJob}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              โพสต์งานใหม่
            </button>
          </div>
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

      {/* Total Pageviews Counter (Home only shows total count) */}
      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2 text-xs text-gray-600 shadow-xs">
            <Eye className="h-3.5 w-3.5 shrink-0 text-[#1E3A8A]" />
            <span>
              จำนวนการเข้าชมทั้งหมด{' '}
              <strong className="font-bold text-slate-900 tabular-nums">
                {typeof totalViews === 'number' ? totalViews.toLocaleString('th-TH') : '—'}
              </strong>{' '}
              ครั้ง
            </span>
          </div>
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
