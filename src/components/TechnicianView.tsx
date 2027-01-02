import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Crown,
  ImagePlus,
  LocateFixed,
  Lock,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  Save,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  User,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  REGION_ZONES,
  RegionZoneId,
  findZoneByProvince,
  formatStructuredServiceArea,
  parseServiceAreaToStructured,
} from '../data/filterData';
import { CATEGORIES, CATEGORY_MAP, PORTFOLIO_PRESETS } from '../data/seed';
import {
  TECHNICIAN_LEVELS,
  computeRatingSummary,
  formatCategoryCountLimit,
  getCustomerLevelInfo,
  getMaxCategoriesForLevel,
  getNextLevelMeta,
  getSuggestedTechnicianLevel,
  getTechnicianLevelMeta,
  normalizeTechnicianLevel,
} from '../data/levels';
import {
  ChatRoom,
  EscrowPayment,
  GeoPoint,
  JobApplication,
  JobPost,
  KycSubmission,
  MembershipBillingCycle,
  MembershipOrder,
  MilestoneFileRef,
  MilestoneRecord,
  PlatformPaymentSettings,
  PortfolioItem,
  Review,
  TechnicianLevel,
  TechnicianProfile,
  TechnicianType,
  TradeCategory,
} from '../types';
import { getJobChatRoomId, getTechSupportRoomId } from '../utils/chat';
import { ESCROW_STATUS_META } from '../utils/escrow';
import { KYC_STATUS_META } from '../utils/kyc';
import { getMilestoneSummaryLabel } from '../utils/milestones';
import { KycVerificationWizard } from './KycVerificationWizard';
import { LevelUpgradePanel } from './LevelUpgradePanel';
import { compressImageFile } from '../utils/image';
import {
  SERVICE_RADIUS_OPTIONS,
  findNearestAreaByPoint,
  formatDistanceKm,
  formatServiceRadiusLabel,
  getCoordinatesForArea,
  haversineDistanceKm,
  requestCurrentLocation,
  resolveJobLocation,
  resolveTechnicianLocation,
} from '../utils/location';
import { formatThaiCurrency, formatThaiDate } from '../utils/storage';
import { CustomSelect } from './CustomSelect';
import { SmartImage } from './SmartImage';

interface SaveResult {
  ok: boolean;
  error?: string;
}

interface TechnicianViewProps {
  technicians: TechnicianProfile[];
  currentUserUid: string;
  isAdmin: boolean;
  activeTechId: string;
  onChangeActiveTechId: (id: string) => void;
  onSaveProfile: (profile: TechnicianProfile, isNew: boolean) => Promise<SaveResult>;
  jobs: JobPost[];
  applications: JobApplication[];
  reviews?: Review[];
  onApplyJob: (jobId: string, technician: TechnicianProfile, message: string) => void;
  onWithdrawApplication?: (applicationId: string) => void;
  onOpenReviewCustomer?: (job: JobPost) => void;
  escrowPayments?: EscrowPayment[];
  onOpenEscrow?: (job: JobPost) => void;
  kycSubmissions?: KycSubmission[];
  onSubmitKyc?: (
    payload: Omit<KycSubmission, 'id' | 'submittedAt' | 'updatedAt' | 'status'>
  ) => Promise<boolean>;
  milestones?: MilestoneRecord[];
  onOpenMilestone?: (job: JobPost) => void;
  membershipOrders?: MembershipOrder[];
  platformPayment?: PlatformPaymentSettings | null;
  onSubmitMembershipOrder?: (payload: {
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
  defaultTab?: 'profile' | 'jobs' | 'applied' | 'kyc' | 'upgrade';
  onTabChange?: (tab: 'profile' | 'jobs' | 'applied' | 'kyc' | 'upgrade') => void;
  chatRooms?: ChatRoom[];
  onOpenJobChat?: (job: JobPost) => void;
  onOpenSupportChat?: (draftText?: string) => void;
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
  reviews = [],
  onApplyJob,
  onWithdrawApplication,
  onOpenReviewCustomer,
  escrowPayments = [],
  onOpenEscrow,
  kycSubmissions = [],
  onSubmitKyc,
  milestones = [],
  onOpenMilestone,
  membershipOrders = [],
  platformPayment = null,
  onSubmitMembershipOrder,
  onNotify,
  defaultTab = 'profile',
  onTabChange,
  chatRooms = [],
  onOpenJobChat,
  onOpenSupportChat,
}: TechnicianViewProps) {
  const [activeTab, setActiveTab] = useState<'profile' | 'jobs' | 'applied' | 'kyc' | 'upgrade'>(
    defaultTab
  );
  const [isCreatingNew, setIsCreatingNew] = useState(false);

  const supportUnreadCount = useMemo(() => {
    if (!currentUserUid) return 0;
    const roomId = getTechSupportRoomId(currentUserUid);
    return chatRooms.find((r) => r.id === roomId)?.unreadByTechnician || 0;
  }, [chatRooms, currentUserUid]);

  const switchTab = (tab: 'profile' | 'jobs' | 'applied' | 'kyc' | 'upgrade') => {
    setActiveTab(tab);
    onTabChange?.(tab);
  };

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  // Normal users can only edit profiles bound to their own Firebase user.uid
  const manageableTechnicians = useMemo(
    () => (isAdmin ? technicians : technicians.filter((t) => t.ownerUid === currentUserUid)),
    [isAdmin, technicians, currentUserUid]
  );

  const activeProfile = useMemo(
    () => manageableTechnicians.find((t) => t.id === activeTechId) || manageableTechnicians[0],
    [manageableTechnicians, activeTechId]
  );

  // Editable form state
  const [name, setName] = useState('');
  const [type, setType] = useState<TechnicianType>('individual');
  const [teamSize, setTeamSize] = useState(4);
  const [categories, setCategories] = useState<TradeCategory[]>(['network']);
  const [phone, setPhone] = useState('');
  const [lineId, setLineId] = useState('');
  const [baseZoneId, setBaseZoneId] = useState<'' | RegionZoneId>('');
  const [baseProvince, setBaseProvince] = useState('');
  const [baseDistrict, setBaseDistrict] = useState('');
  const [extraProvinces, setExtraProvinces] = useState<string[]>([]);
  const [serviceRadiusKm, setServiceRadiusKm] = useState<number>(30);
  const [location, setLocation] = useState<GeoPoint | undefined>(undefined);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [experienceYears, setExperienceYears] = useState(3);
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [formError, setFormError] = useState('');
  const [levelLimitMessage, setLevelLimitMessage] = useState('');
  const [showLevelGuide, setShowLevelGuide] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isUploadingPf, setIsUploadingPf] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const pfFileInputRef = useRef<HTMLInputElement | null>(null);
  const editPfFileInputRef = useRef<HTMLInputElement | null>(null);

  // Portfolio add fields
  const [pfTitle, setPfTitle] = useState('');
  const [pfDesc, setPfDesc] = useState('');
  const [pfImageUrl, setPfImageUrl] = useState(PORTFOLIO_PRESETS[0].url);
  const [pfCustomUrl, setPfCustomUrl] = useState('');
  const [pfYear, setPfYear] = useState('2026');

  // Inline portfolio edit state
  const [editingPfId, setEditingPfId] = useState<string | null>(null);
  const [editPfTitle, setEditPfTitle] = useState('');
  const [editPfDesc, setEditPfDesc] = useState('');
  const [editPfYear, setEditPfYear] = useState('2026');
  const [editPfImageUrl, setEditPfImageUrl] = useState('');

  // Job board state
  const [jobCategoryFilter, setJobCategoryFilter] = useState<'all' | TradeCategory>('all');
  const [sortJobsByNearest, setSortJobsByNearest] = useState(false);
  const [techJobOrigin, setTechJobOrigin] = useState<GeoPoint | null>(null);
  const [isLocatingJobs, setIsLocatingJobs] = useState(false);
  const [applyingJob, setApplyingJob] = useState<JobPost | null>(null);
  const [applyMessage, setApplyMessage] = useState('');
  const [confirmWithdrawApp, setConfirmWithdrawApp] = useState<JobApplication | null>(null);

  useEffect(() => {
    if (isCreatingNew) return;
    if (!activeProfile) {
      setName('');
      setType('individual');
      setTeamSize(3);
      setCategories(['network']);
      setPhone('');
      setLineId('');
      setBaseZoneId('');
      setBaseProvince('');
      setBaseDistrict('');
      setExtraProvinces([]);
      setServiceRadiusKm(30);
      setLocation(undefined);
      setLocationError('');
      setExperienceYears(2);
      setBio('');
      setAvatarUrl('');
      setAvatarUrlInput('');
      setPortfolio([]);
      setEditingPfId(null);
      setFormError('');
      setLevelLimitMessage('');
      return;
    }
    setName(activeProfile.name);
    setType(activeProfile.type);
    setTeamSize(activeProfile.type === 'team' ? Math.max(2, activeProfile.teamSize) : 4);
    setCategories(activeProfile.categories);
    setPhone(activeProfile.phone);
    setLineId(activeProfile.lineId || '');

    if (activeProfile.baseZoneId || activeProfile.baseProvince) {
      const matchedZone =
        (activeProfile.baseZoneId as RegionZoneId | undefined) ||
        findZoneByProvince(activeProfile.baseProvince || '')?.id ||
        '';
      setBaseZoneId(matchedZone);
      setBaseProvince(activeProfile.baseProvince || '');
      setBaseDistrict(activeProfile.baseDistrict || '');
      setExtraProvinces(
        Array.isArray(activeProfile.serviceProvinces)
          ? activeProfile.serviceProvinces.filter((p) => p !== activeProfile.baseProvince)
          : []
      );
    } else {
      const parsed = parseServiceAreaToStructured(activeProfile.serviceArea);
      setBaseZoneId(parsed.zoneId);
      setBaseProvince(parsed.province);
      setBaseDistrict(parsed.district);
      setExtraProvinces(parsed.extraProvinces);
    }

    setServiceRadiusKm(
      typeof activeProfile.serviceRadiusKm === 'number' ? activeProfile.serviceRadiusKm : 30
    );
    setLocation(activeProfile.location);
    setLocationError('');
    setExperienceYears(activeProfile.experienceYears);
    setBio(activeProfile.bio);
    setAvatarUrl(activeProfile.avatarUrl || '');
    setAvatarUrlInput(
      activeProfile.avatarUrl && !activeProfile.avatarUrl.startsWith('data:')
        ? activeProfile.avatarUrl
        : ''
    );
    setPortfolio(Array.isArray(activeProfile.portfolio) ? activeProfile.portfolio : []);
    setEditingPfId(null);
    setFormError('');
    setLevelLimitMessage('');
  }, [activeProfile, isCreatingNew]);

  const activeZoneObj = useMemo(
    () => REGION_ZONES.find((z) => z.id === baseZoneId) || null,
    [baseZoneId]
  );

  const zoneProvinces = useMemo(
    () => (activeZoneObj ? activeZoneObj.provinces : []),
    [activeZoneObj]
  );

  const activeProvinceObj = useMemo(
    () => zoneProvinces.find((p) => p.name === baseProvince) || null,
    [zoneProvinces, baseProvince]
  );

  const availableDistricts = useMemo(
    () => (activeProvinceObj ? activeProvinceObj.districts : []),
    [activeProvinceObj]
  );

  const previewServiceArea = useMemo(
    () =>
      formatStructuredServiceArea({
        baseProvince,
        baseDistrict,
        serviceRadiusKm,
        extraProvinces,
      }),
    [baseProvince, baseDistrict, serviceRadiusKm, extraProvinces]
  );

  const startCreateNew = () => {
    setIsCreatingNew(true);
    setName('');
    setType('individual');
    setTeamSize(3);
    setCategories(['network']);
    setPhone('');
    setLineId('');
    setBaseZoneId('');
    setBaseProvince('');
    setBaseDistrict('');
    setExtraProvinces([]);
    setServiceRadiusKm(30);
    setLocation(undefined);
    setLocationError('');
    setLevelLimitMessage('');
    setExperienceYears(2);
    setBio('');
    setAvatarUrl('');
    setAvatarUrlInput('');
    setPortfolio([]);
    setEditingPfId(null);
    setFormError('');
  };

  const cancelCreateNew = () => {
    setIsCreatingNew(false);
    setFormError('');
  };

  const activeLevel = useMemo(
    () => (isCreatingNew || !activeProfile ? 1 : normalizeTechnicianLevel(activeProfile.level)),
    [isCreatingNew, activeProfile]
  );
  const activeLevelMeta = useMemo(() => getTechnicianLevelMeta(activeLevel), [activeLevel]);
  const maxAllowedCategories = useMemo(
    () => getMaxCategoriesForLevel(activeLevel),
    [activeLevel]
  );
  const nextLevelMeta = useMemo(() => getNextLevelMeta(activeLevel), [activeLevel]);

  const activeTechReviews = useMemo(() => {
    if (!activeProfile || isCreatingNew) return [];
    return reviews.filter(
      (r) => r.direction === 'customer_to_tech' && r.targetTechnicianId === activeProfile.id
    );
  }, [reviews, activeProfile, isCreatingNew]);

  const activeTechRatingSummary = useMemo(
    () => computeRatingSummary(activeTechReviews),
    [activeTechReviews]
  );

  const suggestedActiveLevel = useMemo(
    () =>
      getSuggestedTechnicianLevel(
        activeTechRatingSummary.count,
        activeTechRatingSummary.average
      ),
    [activeTechRatingSummary]
  );

  const customerLevelByUid = useMemo(() => {
    const grouped: Record<string, Review[]> = {};
    reviews.forEach((r) => {
      if (r.direction === 'tech_to_customer' && r.targetCustomerUid) {
        if (!grouped[r.targetCustomerUid]) grouped[r.targetCustomerUid] = [];
        grouped[r.targetCustomerUid].push(r);
      }
    });
    const map: Record<string, ReturnType<typeof getCustomerLevelInfo>> = {};
    Object.entries(grouped).forEach(([uid, list]) => {
      map[uid] = getCustomerLevelInfo(list);
    });
    return map;
  }, [reviews]);

  const customerReviewByJobId = useMemo(() => {
    const map: Record<string, Review> = {};
    reviews.forEach((r) => {
      if (r.direction === 'tech_to_customer') {
        map[r.jobId] = r;
      }
    });
    return map;
  }, [reviews]);

  const toggleCategory = (catId: TradeCategory) => {
    setFormError('');
    setCategories((prev) => {
      if (prev.includes(catId)) {
        setLevelLimitMessage('');
        return prev.filter((id) => id !== catId);
      }
      if (prev.length >= maxAllowedCategories) {
        const nextHint = nextLevelMeta
          ? ` (อัปเกรดเป็น Level ${nextLevelMeta.level} เพื่อรับได้สูงสุด ${nextLevelMeta.limitLabel.replace('รับได้ ', '')})`
          : '';
        const msg = `ต้องเพิ่ม Level ระดับช่างก่อนจึงจะเลือกสายงานเพิ่มได้ — ระดับปัจจุบัน ${activeLevelMeta.shortLabel} ${activeLevelMeta.limitLabel}${nextHint}`;
        setLevelLimitMessage(msg);
        onNotify?.(msg, 'warning');
        return prev;
      }
      setLevelLimitMessage('');
      return [...prev, catId];
    });
  };

  const toggleExtraProvince = (provinceName: string) => {
    setExtraProvinces((prev) =>
      prev.includes(provinceName)
        ? prev.filter((p) => p !== provinceName)
        : [...prev, provinceName]
    );
  };

  const handleBaseZoneChange = (nextZoneId: '' | RegionZoneId) => {
    setBaseZoneId(nextZoneId);
    setBaseProvince('');
    setBaseDistrict('');
    setExtraProvinces([]);
  };

  const handleBaseProvinceChange = (nextProvince: string) => {
    setBaseProvince(nextProvince);
    setBaseDistrict('');
    setExtraProvinces((prev) => prev.filter((p) => p !== nextProvince));
  };

  const handleDetectProfileLocation = async () => {
    setLocationError('');
    setIsLocating(true);
    try {
      const point = await requestCurrentLocation();
      setLocation(point);
      const nearestArea = findNearestAreaByPoint(point);
      if (nearestArea) {
        setBaseZoneId(nearestArea.zoneId);
        setBaseProvince(nearestArea.province);
        setBaseDistrict(nearestArea.district);
        setExtraProvinces((prev) => prev.filter((p) => p !== nearestArea.province));
      }
      onNotify?.(
        nearestArea
          ? `ระบุพื้นที่ฐานใกล้ ${nearestArea.district ? `${nearestArea.district}, ` : ''}${nearestArea.province} แล้ว กรุณาตรวจสอบและกด "บันทึกโปรไฟล์"`
          : `ดึงตำแหน่งใกล้${point.label ? ` ${point.label}` : 'คุณ'}เรียบร้อยแล้ว กรุณากด "บันทึกโปรไฟล์" เพื่อบันทึก`,
        'info'
      );
    } catch (err) {
      setLocationError(err instanceof Error ? err.message : 'ไม่สามารถระบุตำแหน่งได้');
    } finally {
      setIsLocating(false);
    }
  };

  const handleAvatarFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError('');
    setIsUploadingAvatar(true);
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 400,
        maxHeight: 400,
        quality: 0.78,
        maxDataUrlBytes: 60 * 1024,
      });
      setAvatarUrl(compressed);
      setAvatarUrlInput('');
      onNotify?.('อัปโหลดรูปโปรไฟล์แล้ว กรุณากด "บันทึกโปรไฟล์" เพื่อบันทึกการเปลี่ยนแปลง', 'info');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'ไม่สามารถประมวลผลรูปโปรไฟล์ได้');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleApplyAvatarUrl = () => {
    const trimmed = avatarUrlInput.trim();
    if (!trimmed) {
      setAvatarUrl('');
      return;
    }
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/')) {
      setFormError('กรุณากรอกลิงก์รูปภาพที่ขึ้นต้นด้วย http:// หรือ https://');
      return;
    }
    setFormError('');
    setAvatarUrl(trimmed);
  };

  const handlePortfolioFileChange = async (
    e: ChangeEvent<HTMLInputElement>,
    target: 'new' | 'edit'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError('');
    setIsUploadingPf(true);
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 960,
        maxHeight: 720,
        quality: 0.72,
        maxDataUrlBytes: 120 * 1024,
      });
      if (target === 'new') {
        setPfImageUrl(compressed);
        setPfCustomUrl('');
      } else {
        setEditPfImageUrl(compressed);
      }
      onNotify?.('เลือกรูปภาพผลงานแล้ว อย่าลืมกด "บันทึกโปรไฟล์" หลังแก้ไขเสร็จ', 'info');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'ไม่สามารถประมวลผลรูปผลงานได้');
    } finally {
      setIsUploadingPf(false);
    }
  };

  const handleAddPortfolio = () => {
    if (!pfTitle.trim()) return;
    const chosenImage = pfCustomUrl.trim() || pfImageUrl || PORTFOLIO_PRESETS[0].url;
    const newItem: PortfolioItem = {
      id: `pf-${Date.now()}`,
      title: pfTitle.trim(),
      description: pfDesc.trim() || 'ผลงานติดตั้งและตรวจสอบมาตรฐานหน้างาน',
      imageUrl: chosenImage,
      completedYear: pfYear.trim() || '2026',
    };
    setPortfolio((prev) => [newItem, ...prev]);
    setPfTitle('');
    setPfDesc('');
    setPfCustomUrl('');
    setPfImageUrl(PORTFOLIO_PRESETS[0].url);
    onNotify?.('เพิ่มผลงานในรายการแล้ว กรุณากด "บันทึกโปรไฟล์" เพื่ออัปเดตลงฐานข้อมูล', 'info');
  };

  const handleStartEditPortfolio = (item: PortfolioItem) => {
    setEditingPfId(item.id);
    setEditPfTitle(item.title);
    setEditPfDesc(item.description);
    setEditPfYear(item.completedYear);
    setEditPfImageUrl(item.imageUrl);
  };

  const handleSaveEditPortfolio = () => {
    if (!editingPfId || !editPfTitle.trim()) return;
    setPortfolio((prev) =>
      prev.map((item) =>
        item.id === editingPfId
          ? {
              ...item,
              title: editPfTitle.trim(),
              description: editPfDesc.trim() || item.description,
              completedYear: editPfYear.trim() || item.completedYear,
              imageUrl: editPfImageUrl || item.imageUrl,
            }
          : item
      )
    );
    setEditingPfId(null);
    onNotify?.('แก้ไขรายการผลงานแล้ว กรุณากด "บันทึกโปรไฟล์" เพื่อบันทึก', 'info');
  };

  const handleRemovePortfolio = (itemId: string) => {
    setPortfolio((prev) => prev.filter((item) => item.id !== itemId));
    if (editingPfId === itemId) setEditingPfId(null);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setFormError('กรุณากรอกชื่อช่าง/ทีมช่าง และเบอร์ติดต่อให้ครบถ้วน');
      return;
    }
    if (!baseZoneId || !baseProvince) {
      setFormError('กรุณาเลือกภาค/โซน และจังหวัดหลักที่เป็นจุดประจำการของคุณ');
      return;
    }
    if (serviceRadiusKm !== 0 && availableDistricts.length > 0 && !baseDistrict) {
      setFormError('กรุณาเลือกเขต/อำเภอหลัก เพื่อใช้อ้างอิงตำแหน่งและรัศมีรับงานให้แม่นยำ');
      return;
    }
    if (categories.length === 0) {
      setFormError('กรุณาเลือกหมวดหมู่ที่รับงานอย่างน้อย 1 สายงาน');
      return;
    }
    if (!isAdmin && categories.length > maxAllowedCategories) {
      setFormError(
        `ระดับปัจจุบัน (${activeLevelMeta.shortLabel}) ${activeLevelMeta.limitLabel} กรุณาลดหมวดหมู่ที่เลือกให้เหลือไม่เกิน ${maxAllowedCategories} สายงาน หรือติดต่อแอดมินเพื่อเพิ่ม Level ระดับช่างก่อน`
      );
      return;
    }

    const canonicalServiceArea = formatStructuredServiceArea({
      baseProvince,
      baseDistrict,
      serviceRadiusKm,
      extraProvinces,
    });
    const normalizedExtraProvinces = Array.from(
      new Set(extraProvinces.filter((p) => p && p !== baseProvince))
    );
    const resolvedBaseLocation =
      location || getCoordinatesForArea(baseProvince, baseDistrict) || undefined;

    const normalizedTeamSize = type === 'team' ? Math.min(10, Math.max(2, Number(teamSize) || 2)) : 1;
    setFormError('');
    setIsSaving(true);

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
          serviceArea: canonicalServiceArea,
          baseZoneId,
          baseProvince,
          baseDistrict,
          serviceProvinces: normalizedExtraProvinces,
          serviceRadiusKm,
          ...(resolvedBaseLocation ? { location: resolvedBaseLocation } : {}),
          experienceYears: Math.max(0, Number(experienceYears) || 0),
          bio: bio.trim() || 'พร้อมให้บริการและเข้าสำรวจหน้างานตามนัดหมาย',
          avatarUrl: avatarUrl || '',
          portfolio,
          status: 'approved',
          featured: false,
          ownerUid: currentUserUid,
          updatedAt: new Date().toISOString(),
        }
      : {
          ...activeProfile,
          name: name.trim(),
          type,
          teamSize: normalizedTeamSize,
          categories,
          phone: phone.trim(),
          lineId: lineId.trim(),
          serviceArea: canonicalServiceArea,
          baseZoneId,
          baseProvince,
          baseDistrict,
          serviceProvinces: normalizedExtraProvinces,
          serviceRadiusKm,
          location: resolvedBaseLocation,
          experienceYears: Math.max(0, Number(experienceYears) || 0),
          bio: bio.trim(),
          avatarUrl: avatarUrl || '',
          portfolio,
          ownerUid: activeProfile.ownerUid || currentUserUid,
          updatedAt: new Date().toISOString(),
        };

    try {
      const result = await onSaveProfile(payload, shouldCreateNew);
      if (result.ok) {
        setIsCreatingNew(false);
        setEditingPfId(null);
      } else if (result.error) {
        setFormError(result.error);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const activeJobOrigin = useMemo(() => {
    if (techJobOrigin) return { point: techJobOrigin, isApproximate: false };
    if (activeProfile) return resolveTechnicianLocation(activeProfile);
    return null;
  }, [techJobOrigin, activeProfile]);

  const filteredJobs = useMemo(() => {
    const items = jobs
      .filter((job) => {
        if (job.status !== 'open') return false;
        if (jobCategoryFilter !== 'all' && job.category !== jobCategoryFilter) return false;
        return true;
      })
      .map((job) => {
        if (!activeJobOrigin) {
          return { job, distanceKm: null as number | null, isApprox: false };
        }
        const jobLoc = resolveJobLocation(job);
        if (!jobLoc) {
          return { job, distanceKm: null as number | null, isApprox: false };
        }
        return {
          job,
          distanceKm: haversineDistanceKm(activeJobOrigin.point, jobLoc.point),
          isApprox: activeJobOrigin.isApproximate || jobLoc.isApproximate,
        };
      });

    if (sortJobsByNearest && activeJobOrigin) {
      items.sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    }

    return items;
  }, [jobs, jobCategoryFilter, activeJobOrigin, sortJobsByNearest]);

  const handleToggleSortJobsByNearest = async () => {
    if (sortJobsByNearest) {
      setSortJobsByNearest(false);
      return;
    }
    if (activeJobOrigin) {
      setSortJobsByNearest(true);
      return;
    }
    setIsLocatingJobs(true);
    try {
      const point = await requestCurrentLocation();
      setTechJobOrigin(point);
      setSortJobsByNearest(true);
      onNotify?.(`เรียงลำดับงานที่ใกล้${point.label ? ` ${point.label}` : 'ตำแหน่งของคุณ'}ก่อนแล้ว`, 'info');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'ไม่สามารถระบุตำแหน่งได้', 'warning');
    } finally {
      setIsLocatingJobs(false);
    }
  };

  const appliedJobIds = useMemo(() => {
    if (!activeProfile) return new Set<string>();
    return new Set(
      applications.filter((app) => app.technicianId === activeProfile.id).map((app) => app.jobId)
    );
  }, [applications, activeProfile]);

  const myApplications = useMemo(() => {
    const myTechIds = new Set(manageableTechnicians.map((t) => t.id));
    return applications.filter(
      (app) => app.applicantUid === currentUserUid || myTechIds.has(app.technicianId)
    );
  }, [applications, currentUserUid, manageableTechnicians]);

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

  const displayInitial = (name || activeProfile?.name || 'ช').trim().charAt(0).toUpperCase();

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-8 sm:px-6 lg:px-8">
      {/* Header & Account Switcher */}
      <div className="flex flex-col gap-4 border-b border-gray-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            พื้นที่สำหรับช่างและทีมช่าง
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            จัดการโปรไฟล์ อัปโหลดรูปโปรไฟล์และผลงาน รวมถึงกดสมัครรับงานที่ลูกค้าประกาศหาช่างได้ทันที
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isCreatingNew && manageableTechnicians.length > 0 && (
            <div className="flex items-center gap-2">
              <label
                htmlFor="active-tech-select"
                className="whitespace-nowrap text-xs font-medium text-gray-600"
              >
                โปรไฟล์ที่ใช้งาน:
              </label>
              <CustomSelect
                id="active-tech-select"
                sheetTitle="เลือกโปรไฟล์ที่ใช้งาน"
                value={activeProfile?.id || ''}
                onChange={(val) => onChangeActiveTechId(val)}
                options={manageableTechnicians.map((t) => ({
                  value: t.id,
                  label: t.name,
                  sublabel: t.type === 'team' ? `ทีม ${t.teamSize} คน` : 'คนเดียว',
                }))}
                className="min-w-[180px] rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
          )}

          {manageableTechnicians.length > 0 &&
            (isCreatingNew ? (
              <button
                type="button"
                onClick={cancelCreateNew}
                className="whitespace-nowrap rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                ยกเลิกการสร้างใหม่
              </button>
            ) : (
              <button
                type="button"
                onClick={startCreateNew}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-900 bg-white px-4 py-2 text-sm font-semibold text-blue-900 transition-colors hover:bg-blue-50"
              >
                <Plus className="h-4 w-4" />
                สร้างโปรไฟล์ใหม่
              </button>
            ))}

          {onOpenSupportChat && (
            <button
              type="button"
              onClick={() => onOpenSupportChat()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-300 bg-sky-50 px-3.5 py-2 text-sm font-semibold text-sky-900 transition-colors hover:bg-sky-100"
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
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex items-center gap-2 overflow-x-auto border-b border-gray-200 scrollbar-none">
        <button
          type="button"
          onClick={() => switchTab('profile')}
          className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
            activeTab === 'profile'
              ? 'border-blue-900 text-blue-900'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <User className="h-4 w-4 shrink-0" />
          จัดการโปรไฟล์ตนเอง
        </button>
        <button
          type="button"
          onClick={() => switchTab('jobs')}
          className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
            activeTab === 'jobs'
              ? 'border-blue-900 text-blue-900'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <ClipboardList className="h-4 w-4 shrink-0" />
          งานที่ลูกค้าโพสต์หาช่าง
          <span className="tabular-nums text-xs text-sky-700">
            ({jobs.filter((j) => j.status === 'open').length})
          </span>
        </button>
        <button
          type="button"
          onClick={() => switchTab('applied')}
          className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
            activeTab === 'applied'
              ? 'border-blue-900 text-blue-900'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <Send className="h-4 w-4 shrink-0" />
          งานที่ฉันสมัคร
          <span className="tabular-nums text-xs text-sky-700">({myApplications.length})</span>
        </button>
        {!isCreatingNew && activeProfile && onSubmitKyc && (
          <button
            type="button"
            onClick={() => switchTab('kyc')}
            className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
              activeTab === 'kyc'
                ? 'border-blue-900 text-blue-900'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            ยืนยันตัวตน (KYC)
            {(() => {
              const kycRec = kycSubmissions.find((k) => k.techId === activeProfile.id);
              const kycState = kycRec?.status || activeProfile.kycStatus || 'none';
              if (kycState === 'approved') {
                return <BadgeCheck className="h-4 w-4 text-emerald-600" />;
              }
              if (kycState === 'pending') {
                return (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                    รอตรวจ
                  </span>
                );
              }
              if (kycState === 'rejected') {
                return (
                  <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-800">
                    แก้ไข
                  </span>
                );
              }
              return null;
            })()}
          </button>
        )}
        {!isCreatingNew && activeProfile && onSubmitMembershipOrder && (
          <button
            type="button"
            onClick={() => switchTab('upgrade')}
            className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
              activeTab === 'upgrade'
                ? 'border-blue-900 text-blue-900'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <Crown className="h-4 w-4 shrink-0 text-amber-500" />
            อัปเกรด Level
            {membershipOrders.some(
              (o) => o.techId === activeProfile.id && o.status === 'pending'
            ) && (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                รอตรวจ
              </span>
            )}
          </button>
        )}
      </div>

      {/* Tab 5: Membership & 5-Level Upgrade */}
      {activeTab === 'upgrade' &&
        !isCreatingNew &&
        activeProfile &&
        onSubmitMembershipOrder && (() => {
          const techReviews = reviews.filter(
            (r) => r.direction === 'customer_to_tech' && r.targetTechnicianId === activeProfile.id
          );
          const ratingStats = computeRatingSummary(techReviews);
          return (
            <LevelUpgradePanel
              profile={activeProfile}
              currentUserUid={currentUserUid}
              avgRating={ratingStats.count > 0 ? ratingStats.average : null}
              reviewCount={ratingStats.count}
              platformPayment={platformPayment}
              orders={membershipOrders}
              onSubmitOrder={onSubmitMembershipOrder}
              onNotify={onNotify}
            />
          );
        })()}

      {/* Tab 4: KYC & Portfolio Verification */}
      {activeTab === 'kyc' && !isCreatingNew && activeProfile && onSubmitKyc && (
        <KycVerificationWizard
          profile={activeProfile}
          currentUserUid={currentUserUid}
          existingSubmission={kycSubmissions.find((k) => k.techId === activeProfile.id) || null}
          onSubmitKyc={onSubmitKyc}
          onNotify={onNotify}
        />
      )}

      {/* Tab 1: Profile Management */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="mt-6 space-y-6">
          {/* Compact Top Form Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200/80 bg-white px-5 py-4 shadow-xs sm:px-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {isCreatingNew || !activeProfile
                  ? 'สร้างโปรไฟล์ช่าง / ทีมช่างใหม่'
                  : 'แก้ไขข้อมูลโปรไฟล์ช่าง'}
              </h2>
              {!isCreatingNew && activeProfile && (
                <p
                  className={`mt-0.5 text-xs font-medium ${STATUS_LABEL[activeProfile.status].className}`}
                >
                  สถานะ: {STATUS_LABEL[activeProfile.status].text}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {isSaving ? 'กำลังบันทึก...' : 'บันทึกโปรไฟล์'}
            </button>
          </div>

          {/* Inline KYC Status Banner inside Profile Tab */}
          {!isCreatingNew && activeProfile && onSubmitKyc && (() => {
            const kycRec = kycSubmissions.find((k) => k.techId === activeProfile.id);
            const kycState = kycRec?.status || activeProfile.kycStatus || 'none';
            const kycMeta = KYC_STATUS_META[kycState];
            const isCompany = (kycRec?.entityType || activeProfile.kycEntityType) === 'company';
            return (
              <div
                className={`flex flex-col gap-3 rounded-2xl border px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${kycMeta.badgeClass}`}
              >
                <div className="flex items-start gap-2.5">
                  {kycState === 'approved' ? (
                    <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
                  )}
                  <div className="text-xs">
                    <p className="text-sm font-bold">
                      {kycState === 'approved'
                        ? isCompany
                          ? 'Verified Company · ยืนยันตัวตนนิติบุคคลแล้ว'
                          : 'ยืนยันตัวตนแล้ว (Verified)'
                        : kycMeta.label}
                    </p>
                    <p className="mt-0.5 opacity-90">
                      {kycState === 'none'
                        ? 'ส่งเอกสาร KYC และหลักฐานผลงานเพื่อรับป้าย Verified และเข้าโควตาหลักประจำเขต/อำเภอ'
                        : kycState === 'pending'
                        ? 'เอกสารของคุณถูกส่งแล้ว ทีมงานกำลังตรวจสอบความถูกต้อง'
                        : kycState === 'rejected'
                        ? `เหตุผล: ${kycRec?.rejectionReason || activeProfile.kycRejectionReason || 'กรุณาตรวจสอบและส่งข้อมูลใหม่'}`
                        : 'โปรไฟล์ของคุณแสดงป้ายยืนยันตัวตนและถูกนับในโควตาหลักเรียบร้อยแล้ว'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => switchTab('kyc')}
                  className="shrink-0 self-start rounded-xl border border-current/25 bg-white px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-gray-50 sm:self-auto"
                >
                  {kycState === 'none'
                    ? 'เริ่มยืนยันตัวตน (KYC)'
                    : kycState === 'rejected'
                    ? 'แก้ไขและส่งใหม่'
                    : 'ดูสถานะ KYC'}
                </button>
              </div>
            );
          })()}

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-relaxed text-red-700"
            >
              {formError}
            </div>
          )}

          {/* Group 1: Profile Photo & Service Type */}
          <section className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-xs sm:p-6">
            <div className="border-b border-gray-100 pb-3.5">
              <h3 className="text-base font-bold text-slate-900">
                1. รูปโปรไฟล์ & รูปแบบการให้บริการ
              </h3>
              <p className="mt-0.5 text-xs text-gray-500">
                อัปโหลดรูปภาพหรือโลโก้ทีมช่าง และเลือกรูปแบบการรับงานของคุณ
              </p>
            </div>

            {/* Profile Photo / Logo */}
            <div className="mt-5 flex flex-col gap-5 rounded-xl bg-gray-50/80 p-4 sm:flex-row sm:items-center sm:p-5">
              <div className="relative shrink-0 self-start sm:self-center">
                {avatarUrl ? (
                  <SmartImage
                    src={avatarUrl}
                    alt="รูปโปรไฟล์ช่าง"
                    fallbackLabel={displayInitial}
                    className="h-24 w-24 rounded-full border-2 border-white object-cover shadow-sm"
                  />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-white bg-blue-900 text-3xl font-bold text-white shadow-sm">
                    {displayInitial}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={isUploadingAvatar}
                  aria-label="เปลี่ยนรูปโปรไฟล์"
                  className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-sky-600 text-white shadow-sm transition-colors hover:bg-sky-700"
                >
                  <Camera className="h-4 w-4" />
                </button>
              </div>

              <div className="min-w-0 flex-1 space-y-3">
                <div>
                  <p className="text-sm font-semibold text-gray-900">รูปโปรไฟล์ / โลโก้ทีมช่าง</p>
                  <p className="mt-0.5 text-xs text-gray-600">
                    อัปโหลดรูปจากเครื่องหรือมือถือ (ย่อขนาดอัตโนมัติ รองรับ JPG, PNG, WebP) หรือวางลิงก์รูปภาพ
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-700 disabled:opacity-60"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {isUploadingAvatar ? 'กำลังอัปโหลด...' : 'เลือกรูปโปรไฟล์จากเครื่อง'}
                  </button>

                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarUrl('');
                        setAvatarUrlInput('');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      ลบรูป
                    </button>
                  )}
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="url"
                    value={avatarUrlInput}
                    onChange={(e) => setAvatarUrlInput(e.target.value)}
                    placeholder="หรือวางลิงก์รูปภาพ https://..."
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs text-gray-900 focus:border-sky-600 focus:outline-none sm:max-w-sm"
                  />
                  <button
                    type="button"
                    onClick={handleApplyAvatarUrl}
                    className="self-start rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-100 sm:self-auto"
                  >
                    ใช้ลิงก์นี้
                  </button>
                </div>
              </div>
            </div>

            {/* Service type toggle */}
            <div className="mt-6">
              <p className="text-sm font-semibold text-gray-800">รูปแบบการให้บริการ</p>
              <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:max-w-2xl">
                <button
                  type="button"
                  onClick={() => setType('individual')}
                  className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
                    type === 'individual'
                      ? 'border-blue-900 bg-blue-50 text-blue-900'
                      : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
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
                  className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
                    type === 'team'
                      ? 'border-blue-900 bg-blue-50 text-blue-900'
                      : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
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
                    className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 tabular-nums focus:border-sky-600 focus:outline-none"
                  />
                </div>
              )}
            </div>
          </section>

          {/* Group 2: Trade Categories & General Info */}
          <section className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-xs sm:p-6">
            <div className="border-b border-gray-100 pb-3.5">
              <h3 className="text-base font-bold text-slate-900">
                2. สายงานที่รับ & ข้อมูลทั่วไป
              </h3>
              <p className="mt-0.5 text-xs text-gray-500">
                เลือกสายงานที่เชี่ยวชาญ พร้อมระบุชื่อ พื้นที่ให้บริการ และประสบการณ์
              </p>
            </div>

            {/* Categories multi-select with 5-level limit */}
            <div className="mt-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <p className="text-sm font-semibold text-gray-800">
                    หมวดหมู่ที่รับงาน{' '}
                    <span className="font-normal text-gray-500">
                      (เลือกแล้ว{' '}
                      <strong className="font-semibold text-slate-900 tabular-nums">
                        {formatCategoryCountLimit(categories.length, activeLevel)}
                      </strong>
                      )
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${activeLevelMeta.badgeClass}`}
                  >
                    <Award className="h-3.5 w-3.5 shrink-0" />
                    {activeLevelMeta.shortLabel} {activeLevelMeta.name} · {activeLevelMeta.limitLabel}
                  </span>
                  {activeTechRatingSummary.count > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 tabular-nums">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {activeTechRatingSummary.average.toFixed(1)} ({activeTechRatingSummary.count} รีวิว)
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowLevelGuide((prev) => !prev)}
                    className="text-xs font-semibold text-sky-700 underline-offset-2 hover:text-sky-800 hover:underline"
                  >
                    {showLevelGuide ? 'ซ่อนตารางระดับช่าง' : 'ดูสิทธิ์ 5 ระดับ'}
                  </button>
                </div>
              </div>

              {!isCreatingNew && activeProfile && nextLevelMeta && (
                <div className="rounded-xl border border-sky-100 bg-sky-50/60 px-3.5 py-2.5 text-xs text-slate-700">
                  {suggestedActiveLevel > activeLevel ? (
                    <p className="font-semibold text-emerald-800">
                      คะแนนรีวิวของคุณถึงเกณฑ์ Level {suggestedActiveLevel} แล้ว! (เฉลี่ย{' '}
                      {activeTechRatingSummary.average.toFixed(1)} จาก{' '}
                      {activeTechRatingSummary.count} รีวิว) — รอผู้ดูแลระบบตรวจสอบเพื่อเลื่อนระดับ
                    </p>
                  ) : (
                    <p>
                      เกณฑ์เลื่อนเป็น{' '}
                      <strong className="font-semibold text-blue-900">
                        {nextLevelMeta.shortLabel} {nextLevelMeta.name}
                      </strong>
                      : {nextLevelMeta.criteriaLabel}
                      <span className="ml-2 text-gray-500 tabular-nums">
                        (ปัจจุบัน {activeTechRatingSummary.count}/{nextLevelMeta.minReviews} รีวิว ·
                        เฉลี่ย{' '}
                        {activeTechRatingSummary.count > 0
                          ? activeTechRatingSummary.average.toFixed(1)
                          : '0.0'}
                        /{nextLevelMeta.minRating.toFixed(1)})
                      </span>
                    </p>
                  )}
                </div>
              )}

              {levelLimitMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900"
                >
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{levelLimitMessage}</p>
                    <p className="mt-0.5 text-amber-800">
                      หากต้องการเพิ่มระดับช่าง สะสมคะแนนรีวิวจากลูกค้าให้ถึงเกณฑ์หรือติดต่อแอดมินเพื่อพิจารณาปรับ Level
                    </p>
                  </div>
                </div>
              )}

              {showLevelGuide && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-2 rounded-xl border border-gray-200 bg-gray-50/80 p-3 sm:grid-cols-2 lg:grid-cols-5">
                    {TECHNICIAN_LEVELS.map((tier) => {
                      const isCurrent = tier.level === activeLevel;
                      return (
                        <div
                          key={tier.level}
                          className={`rounded-xl border p-3 transition-colors ${
                            isCurrent
                              ? `${tier.borderClass} ${tier.bgClass} ring-1 ring-inset ring-current/15`
                              : 'border-gray-200 bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className={`text-xs font-bold ${tier.accentTextClass}`}>
                              Level {tier.level}
                            </span>
                            {isCurrent && (
                              <span className="text-[10px] font-semibold text-blue-900">
                                ระดับปัจจุบัน
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs font-semibold text-slate-900">{tier.name}</p>
                          <p className="mt-1 text-xs font-bold text-blue-900">{tier.limitLabel}</p>
                          <p className="mt-1 text-[11px] font-medium text-amber-700">
                            เกณฑ์: {tier.criteriaLabel}
                          </p>
                          <p className="mt-1 text-[11px] leading-snug text-gray-500">
                            {tier.description}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {activeTechReviews.length > 0 && (
                    <div className="rounded-xl border border-gray-200 bg-white p-3.5">
                      <p className="text-xs font-bold text-slate-900">
                        รีวิวล่าสุดจากลูกค้า ({activeTechReviews.length})
                      </p>
                      <div className="mt-2.5 space-y-2">
                        {activeTechReviews.slice(0, 5).map((r) => (
                          <div
                            key={r.id}
                            className="rounded-lg border border-gray-100 bg-gray-50/70 px-3 py-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900">{r.reviewerName}</span>
                              <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700 tabular-nums">
                                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                {r.rating}/5 · {formatThaiDate(r.createdAt)}
                              </span>
                            </div>
                            {r.tags && r.tags.length > 0 && (
                              <p className="mt-1 text-[11px] text-sky-800">{r.tags.join(' · ')}</p>
                            )}
                            {r.comment && <p className="mt-1 text-gray-700">{r.comment}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {CATEGORIES.map((cat) => {
                  const checked = categories.includes(cat.id);
                  const isLockedByLevel = !checked && categories.length >= maxAllowedCategories;
                  return (
                    <label
                      key={cat.id}
                      className={`flex cursor-pointer items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm transition-colors ${
                        checked
                          ? 'border-sky-600 bg-sky-50 font-semibold text-blue-900'
                          : isLockedByLevel
                          ? 'border-gray-200 bg-gray-50 text-gray-400 hover:border-amber-300 hover:bg-amber-50/40'
                          : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCategory(cat.id)}
                          className="h-4 w-4 rounded border-gray-300 text-blue-900 focus:ring-sky-600"
                        />
                        <span className="truncate">{cat.label}</span>
                      </span>
                      {isLockedByLevel && (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                      )}
                    </label>
                  );
                })}
              </div>

              {!isAdmin && categories.length > maxAllowedCategories && (
                <p className="text-xs font-medium text-red-600">
                  * โปรไฟล์นี้มีหมวดหมู่เกินสิทธิ์ {activeLevelMeta.shortLabel} ({activeLevelMeta.limitLabel}) กรุณายกเลิกหมวดหมู่ส่วนเกินหรือติดต่อแอดมินเพื่อเพิ่มระดับช่างก่อนบันทึก
                </p>
              )}
            </div>

            {/* General Info */}
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-9">
                <label htmlFor="tech-name" className="block text-sm font-semibold text-gray-800">
                  ชื่อช่าง / ชื่อทีมช่าง <span className="text-red-600">*</span>
                </label>
                <input
                  id="tech-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="เช่น ทีมช่างสมาร์ทเน็ตเวิร์ค"
                  className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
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
                  className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 tabular-nums focus:border-sky-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Fixed Structured Service Area, Base Coordinates & Service Radius */}
            <div className="mt-5 space-y-4 rounded-xl border border-sky-100 bg-sky-50/50 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-[#1E3A8A]" />
                    <p className="text-sm font-semibold text-slate-900">
                      พื้นที่ฐานที่ตั้ง & รัศมีให้บริการ <span className="text-red-600">*</span>
                    </p>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-gray-600">
                    เลือกพื้นที่ตามรายการมาตรฐานเพื่อใช้อ้างอิงกับตำแหน่งลูกค้าและคำนวณรัศมีรับงานอย่างแม่นยำ (ระบบจะปัดเศษพิกัด GPS ~100 เมตรเพื่อความเป็นส่วนตัว)
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleDetectProfileLocation}
                  disabled={isLocating}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
                >
                  <LocateFixed className="h-3.5 w-3.5" />
                  {isLocating
                    ? 'กำลังค้นหาตำแหน่ง...'
                    : location
                    ? 'อัปเดตพื้นที่จาก GPS'
                    : 'ดึงพื้นที่จาก GPS'}
                </button>
              </div>

              {/* 3-Level Fixed Dropdowns */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="tech-zone"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    1. ภาค / โซน <span className="text-red-600">*</span>
                  </label>
                  <CustomSelect
                    id="tech-zone"
                    sheetTitle="เลือกภาค / โซน"
                    value={baseZoneId}
                    placeholder="-- เลือกภาค / โซน --"
                    onChange={(val) => handleBaseZoneChange(val as '' | RegionZoneId)}
                    options={[
                      { value: '', label: '-- เลือกภาค / โซน --' },
                      ...REGION_ZONES.map((zone) => ({
                        value: zone.id,
                        label: zone.label,
                      })),
                    ]}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="tech-province"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    2. จังหวัดหลัก (จุดประจำการ) <span className="text-red-600">*</span>
                  </label>
                  <CustomSelect
                    id="tech-province"
                    sheetTitle="เลือกจังหวัดหลัก"
                    value={baseProvince}
                    disabled={!baseZoneId}
                    placeholder={baseZoneId ? '-- เลือกจังหวัดหลัก --' : 'กรุณาเลือกภาค/โซนก่อน'}
                    onChange={(val) => handleBaseProvinceChange(val)}
                    options={[
                      {
                        value: '',
                        label: baseZoneId ? '-- เลือกจังหวัดหลัก --' : 'กรุณาเลือกภาค/โซนก่อน',
                      },
                      ...zoneProvinces.map((prov) => ({
                        value: prov.name,
                        label: prov.name,
                      })),
                    ]}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="tech-district"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    3. เขต / อำเภอหลัก{' '}
                    {serviceRadiusKm !== 0 && <span className="text-red-600">*</span>}
                  </label>
                  <CustomSelect
                    id="tech-district"
                    sheetTitle="เลือกเขต / อำเภอหลัก"
                    value={baseDistrict}
                    disabled={!baseProvince}
                    placeholder={baseProvince ? '-- เลือกเขต / อำเภอ --' : 'กรุณาเลือกจังหวัดก่อน'}
                    onChange={(val) => setBaseDistrict(val)}
                    options={[
                      {
                        value: '',
                        label: baseProvince ? '-- เลือกเขต / อำเภอ --' : 'กรุณาเลือกจังหวัดก่อน',
                      },
                      ...availableDistricts.map((dist) => ({
                        value: dist,
                        label: dist,
                      })),
                    ]}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400"
                  />
                </div>
              </div>

              {/* Optional additional provinces in the same zone */}
              {activeZoneObj && baseProvince && activeZoneObj.provinces.length > 1 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-gray-700">
                    จังหวัดเพิ่มเติมในโซนเดียวกันที่รับงาน (ไม่บังคับ)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activeZoneObj.provinces
                      .filter((p) => p.name !== baseProvince)
                      .map((p) => {
                        const checked = extraProvinces.includes(p.name);
                        return (
                          <button
                            key={p.name}
                            type="button"
                            onClick={() => toggleExtraProvince(p.name)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                              checked
                                ? 'border-sky-600 bg-sky-600 text-white'
                                : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                            }`}
                          >
                            {checked ? `✓ ${p.name}` : `+ ${p.name}`}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Radius & Canonical Preview */}
              <div className="grid grid-cols-1 items-end gap-3 border-t border-sky-200/70 pt-3.5 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <p className="text-xs font-medium text-gray-600">การแสดงผลและพิกัดอ้างอิง:</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {previewServiceArea || 'กรุณาเลือกภาค จังหวัด และเขต/อำเภอ'}
                    {baseProvince && (
                      <span className="ml-2 text-xs font-medium text-sky-800">
                        · {formatServiceRadiusLabel(serviceRadiusKm)}
                      </span>
                    )}
                  </p>
                  {location && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        บันทึกพิกัด GPS อ้างอิงแล้ว{' '}
                        <span className="tabular-nums text-gray-500">
                          ({location.lat.toFixed(3)}, {location.lng.toFixed(3)})
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setLocation(undefined);
                          setLocationError('');
                        }}
                        className="text-xs font-medium text-gray-500 hover:text-red-600"
                      >
                        ล้างพิกัด GPS
                      </button>
                    </div>
                  )}

                  {locationError && (
                    <p className="mt-1.5 text-xs font-medium text-red-600">{locationError}</p>
                  )}
                </div>

                <div className="sm:col-span-5">
                  <label
                    htmlFor="tech-radius"
                    className="block text-xs font-semibold text-gray-700"
                  >
                    รัศมีที่รับงานจากจุดประจำการ
                  </label>
                  <CustomSelect
                    id="tech-radius"
                    sheetTitle="เลือกรัศมีที่รับงาน"
                    value={String(serviceRadiusKm)}
                    onChange={(val) => setServiceRadiusKm(Number(val))}
                    options={SERVICE_RADIUS_OPTIONS.map((opt) => ({
                      value: String(opt.value),
                      label: opt.label,
                    }))}
                    className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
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
                className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
          </section>

          {/* Group 3: Contact Channels */}
          <section className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-xs sm:p-6">
            <div className="border-b border-gray-100 pb-3.5">
              <h3 className="text-base font-bold text-slate-900">3. ช่องทางติดต่อ</h3>
              <p className="mt-0.5 text-xs text-gray-500">
                ข้อมูลติดต่อที่จะแสดงให้ลูกค้าเห็นในหน้าโปรไฟล์ของคุณ
              </p>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                  className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 tabular-nums focus:border-sky-600 focus:outline-none"
                />
              </div>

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
                  className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Group 4: Portfolio Management */}
          <section className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-xs sm:p-6">
            <div className="border-b border-gray-100 pb-3.5">
              <h3 className="text-base font-bold text-slate-900">
                4. จัดการรูปภาพผลงาน (Portfolio)
              </h3>
              <p className="mt-0.5 text-xs text-gray-500">
                เพิ่ม แก้ไข หรือลบรูปภาพผลงานของคุณได้โดยตรง สามารถอัปโหลดรูปจากเครื่อง เลือกรูปตัวอย่าง หรือวางลิงก์รูปภาพ
              </p>
            </div>

            {/* Add portfolio item */}
            <div className="mt-5 rounded-xl bg-gray-50/80 p-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-3">
                  <SmartImage
                    src={pfCustomUrl.trim() || pfImageUrl}
                    alt="ตัวอย่างรูปผลงานที่จะเพิ่ม"
                    fallbackLabel="รูปผลงาน"
                    className="aspect-[4/3] w-full rounded-xl border border-gray-200 object-cover"
                  />
                </div>

                <div className="space-y-3 lg:col-span-9">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-6">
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
                    <div className="sm:col-span-4">
                      <label htmlFor="pf-preset" className="block text-xs font-semibold text-gray-700">
                        เลือกรูปตัวอย่าง
                      </label>
                      <CustomSelect
                        id="pf-preset"
                        sheetTitle="เลือกรูปตัวอย่างผลงาน"
                        value={
                          PORTFOLIO_PRESETS.some((p) => p.url === pfImageUrl)
                            ? pfImageUrl
                            : ''
                        }
                        placeholder="-- รูปที่อัปโหลดเอง --"
                        onChange={(val) => {
                          if (val) {
                            setPfImageUrl(val);
                            setPfCustomUrl('');
                          }
                        }}
                        options={PORTFOLIO_PRESETS.map((preset) => ({
                          value: preset.url,
                          label: preset.label,
                        }))}
                        className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="pf-year" className="block text-xs font-semibold text-gray-700">
                        ปีที่ทำ
                      </label>
                      <input
                        id="pf-year"
                        type="text"
                        value={pfYear}
                        onChange={(e) => setPfYear(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-sm text-gray-900 tabular-nums focus:border-sky-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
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

                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={pfFileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePortfolioFileChange(e, 'new')}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={isUploadingPf}
                        onClick={() => pfFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-sky-600 bg-white px-3 py-1.5 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-50"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {isUploadingPf ? 'กำลังย่อรูป...' : 'อัปโหลดรูปจากเครื่อง'}
                      </button>
                      <input
                        type="url"
                        value={pfCustomUrl}
                        onChange={(e) => setPfCustomUrl(e.target.value)}
                        placeholder="หรือวางลิงก์รูป https://..."
                        className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-900 focus:border-sky-600 focus:outline-none sm:w-52"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleAddPortfolio}
                      disabled={!pfTitle.trim()}
                      className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <ImagePlus className="h-4 w-4" />
                      เพิ่มผลงาน
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <p className="mt-2.5 text-xs text-gray-500">
              * หลังเพิ่ม แก้ไข หรือลบผลงาน กรุณากดปุ่ม &ldquo;บันทึกโปรไฟล์&rdquo; เพื่ออัปเดตข้อมูลไปยังหน้าลูกค้า
            </p>

            {/* Existing portfolio grid with inline edit */}
            {portfolio.length === 0 ? (
              <p className="mt-5 rounded-xl border border-dashed border-gray-300 px-4 py-8 text-center text-sm text-gray-500">
                ยังไม่มีรายการผลงาน กรุณาเพิ่มตัวอย่างผลงานด้านบน
              </p>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {portfolio.map((item) => {
                  const isEditingThis = editingPfId === item.id;
                  if (isEditingThis) {
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col overflow-hidden rounded-xl border-2 border-sky-500 bg-white p-3.5"
                      >
                        <SmartImage
                          src={editPfImageUrl}
                          alt={editPfTitle}
                          fallbackLabel={editPfTitle}
                          className="aspect-[4/3] w-full rounded-lg object-cover"
                        />
                        <div className="mt-2 flex items-center gap-2">
                          <input
                            ref={editPfFileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={(e) => handlePortfolioFileChange(e, 'edit')}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => editPfFileInputRef.current?.click()}
                            className="inline-flex items-center gap-1 rounded-md border border-sky-600 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-50"
                          >
                            <Upload className="h-3 w-3" />
                            เปลี่ยนรูป
                          </button>
                        </div>
                        <input
                          type="text"
                          value={editPfTitle}
                          onChange={(e) => setEditPfTitle(e.target.value)}
                          placeholder="ชื่อผลงาน"
                          className="mt-2 w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm font-semibold text-gray-900 focus:border-sky-600 focus:outline-none"
                        />
                        <textarea
                          rows={2}
                          value={editPfDesc}
                          onChange={(e) => setEditPfDesc(e.target.value)}
                          placeholder="รายละเอียดผลงาน"
                          className="mt-2 w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-xs text-gray-700 focus:border-sky-600 focus:outline-none"
                        />
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={editPfYear}
                            onChange={(e) => setEditPfYear(e.target.value)}
                            placeholder="ปี"
                            className="w-20 rounded-md border border-gray-300 px-2 py-1 text-xs text-gray-900 tabular-nums focus:border-sky-600 focus:outline-none"
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingPfId(null)}
                              className="rounded-md border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50"
                            >
                              ยกเลิก
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveEditPortfolio}
                              className="inline-flex items-center gap-1 rounded-md bg-blue-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-800"
                            >
                              <Check className="h-3 w-3" />
                              ตกลง
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white"
                    >
                      <SmartImage
                        src={item.imageUrl}
                        alt={item.title}
                        fallbackLabel={item.title}
                        className="aspect-[4/3] w-full object-cover"
                      />
                      <div className="flex flex-1 flex-col p-3.5">
                        <p className="text-sm font-semibold text-gray-900">{item.title}</p>
                        <p className="mt-1 line-clamp-2 text-xs text-gray-600">
                          {item.description}
                        </p>
                        <div className="mt-auto flex items-center justify-between pt-3">
                          <span className="text-xs text-gray-400 tabular-nums">
                            ปี {item.completedYear}
                          </span>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handleStartEditPortfolio(item)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:text-sky-800"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              แก้ไข
                            </button>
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
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Sticky Bottom Save Bar */}
          <div className="sticky bottom-[84px] z-30 rounded-2xl border border-gray-200/90 bg-white/95 px-4 py-3 shadow-[0_-6px_20px_-6px_rgba(15,23,42,0.1)] backdrop-blur-sm md:bottom-0 md:-mx-6 md:rounded-none md:border-x-0 md:border-b-0 md:px-6 md:py-3.5 lg:mx-0 lg:rounded-2xl lg:border lg:px-6">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {name.trim() || 'โปรไฟล์ช่างใหม่'}
                </p>
                <p className="hidden text-xs text-gray-500 sm:block">
                  ตรวจสอบข้อมูลให้ครบถ้วนแล้วกดบันทึกเพื่ออัปเดตโปรไฟล์
                </p>
              </div>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-blue-900 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {isSaving ? 'กำลังบันทึก...' : 'บันทึกโปรไฟล์'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Tab 2: Job Board for Technicians */}
      {activeTab === 'jobs' && (
        <div className="mt-6 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-0.5 scrollbar-none">
              <button
                type="button"
                onClick={() => setJobCategoryFilter('all')}
                className={`shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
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
                  className={`shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    jobCategoryFilter === cat.id
                      ? 'bg-sky-600 text-white'
                      : 'bg-gray-200/70 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {cat.shortLabel}
                </button>
              ))}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleToggleSortJobsByNearest}
                disabled={isLocatingJobs}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  sortJobsByNearest
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'border border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100'
                }`}
              >
                <LocateFixed className="h-3.5 w-3.5 shrink-0" />
                {isLocatingJobs
                  ? 'กำลังหาพิกัด...'
                  : sortJobsByNearest
                  ? 'เรียงใกล้ฉันอยู่'
                  : 'เรียงตามงานใกล้ฉัน'}
              </button>
              <p className="shrink-0 text-sm text-gray-600 tabular-nums">
                เปิดรับสมัคร {filteredJobs.length} งาน
              </p>
            </div>
          </div>

          {filteredJobs.length === 0 ? (
            <div className="rounded-xl border border-gray-200 bg-white px-6 py-14 text-center">
              <p className="text-sm font-medium text-gray-700">
                ไม่มีประกาศงานที่เปิดรับสมัครในหมวดหมู่นี้
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredJobs.map(({ job, distanceKm, isApprox }) => {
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
                          {distanceKm !== null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 tabular-nums">
                                <MapPin className="h-3 w-3" />
                                ห่าง {formatDistanceKm(distanceKm, isApprox)}
                              </span>
                            </>
                          )}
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

                        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500">
                          <span>ผู้ว่าจ้าง: {job.customerName}</span>
                          {(() => {
                            const info = job.customerUid
                              ? customerLevelByUid[job.customerUid] || getCustomerLevelInfo([])
                              : getCustomerLevelInfo([]);
                            return (
                              <span
                                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold leading-none ${info.currentMeta.badgeClass}`}
                              >
                                {info.currentMeta.shortLabel}
                                {info.summary.count > 0 && (
                                  <span className="inline-flex items-center gap-0.5 tabular-nums text-amber-700">
                                    <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                                    {info.summary.average.toFixed(1)} ({info.summary.count})
                                  </span>
                                )}
                              </span>
                            );
                          })()}
                          <span aria-hidden="true">·</span>
                          <span>
                            ติดต่อ:{' '}
                            <span className="font-medium tabular-nums">{job.customerPhone}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">ผู้สมัครแล้ว {appCount} ราย</span>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-row items-center justify-between gap-4 border-t border-gray-100 pt-3 lg:flex-col lg:items-end lg:border-t-0 lg:pt-0">
                        <div className="text-left lg:text-right">
                          <p className="text-xs text-gray-500">งบประมาณ</p>
                          <p className="text-xl font-bold text-blue-900 tabular-nums">
                            {formatThaiCurrency(job.budget)}
                          </p>
                        </div>

                        {alreadyApplied ? (
                          <button
                            type="button"
                            onClick={() => switchTab('applied')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            สมัครแล้ว · ดูสถานะ
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (!activeProfile) {
                                switchTab('profile');
                                onNotify?.(
                                  'กรุณาสร้างและบันทึกโปรไฟล์ช่างของคุณก่อนกดสมัครรับงาน',
                                  'info'
                                );
                                return;
                              }
                              setApplyingJob(job);
                            }}
                            className="whitespace-nowrap rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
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

      {/* Tab 3: Applied Jobs Status */}
      {activeTab === 'applied' && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-col gap-1 border-b border-gray-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">ประวัติและสถานะงานที่ฉันสมัคร</h2>
              <p className="mt-0.5 text-sm text-gray-600">
                ติดตามผลการพิจารณาจากลูกค้า และดูข้อมูลติดต่อเพื่อเริ่มประสานงานเมื่อได้รับเลือก
              </p>
            </div>
            <p className="shrink-0 text-sm text-gray-600 tabular-nums">
              ทั้งหมด {myApplications.length} รายการ
            </p>
          </div>

          {myApplications.length === 0 ? (
            <div className="rounded-2xl border border-gray-200/80 bg-white px-6 py-14 text-center shadow-xs">
              <Send className="mx-auto h-9 w-9 text-gray-400" strokeWidth={1.6} />
              <p className="mt-3 text-sm font-semibold text-slate-900">
                คุณยังไม่ได้สมัครรับงานใด ๆ
              </p>
              <p className="mt-1 text-xs text-gray-500">
                เลือกดูงานที่ลูกค้าโพสต์หาช่าง แล้วกดส่งข้อความเสนอตัวเพื่อรับงานได้ทันที
              </p>
              <button
                type="button"
                onClick={() => switchTab('jobs')}
                className="mt-5 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
              >
                ดูงานที่ลูกค้าโพสต์
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {myApplications.map((app) => {
                const job = jobs.find((j) => j.id === app.jobId);
                const isAccepted =
                  app.status === 'accepted' || (job && job.selectedApplicationId === app.id);
                const isRejected =
                  app.status === 'rejected' ||
                  Boolean(job && job.selectedApplicationId && job.selectedApplicationId !== app.id);
                const isJobClosed = Boolean(job && job.status === 'closed');
                const isDeleted = !job;
                const isPending = !isAccepted && !isRejected && !isJobClosed && !isDeleted;

                return (
                  <article
                    key={app.id}
                    className={`rounded-2xl border p-5 shadow-xs ${
                      isAccepted
                        ? 'border-emerald-300 bg-emerald-50/40'
                        : 'border-gray-200/80 bg-white'
                    }`}
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold ${
                              isAccepted
                                ? 'bg-emerald-100 text-emerald-800'
                                : isRejected
                                ? 'bg-gray-200 text-gray-700'
                                : isJobClosed || isDeleted
                                ? 'bg-slate-100 text-slate-600'
                                : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {isAccepted ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                ลูกค้าเลือกคุณแล้ว
                              </>
                            ) : isRejected ? (
                              <>
                                <XCircle className="h-3.5 w-3.5" />
                                ไม่ได้รับเลือก
                              </>
                            ) : isDeleted ? (
                              'ประกาศงานถูกลบแล้ว'
                            ) : isJobClosed ? (
                              'งานปิดรับสมัครแล้ว'
                            ) : (
                              <>
                                <Clock className="h-3.5 w-3.5" />
                                รอลูกค้าพิจารณา
                              </>
                            )}
                          </span>
                          <span className="text-gray-500">
                            สมัครเมื่อ {formatThaiDate(app.createdAt)}
                          </span>
                          <span className="text-gray-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-gray-600">
                            ในนาม: <strong className="text-slate-800">{app.technicianName}</strong>
                          </span>
                        </div>

                        <h3 className="mt-2.5 text-base font-bold text-slate-900">
                          {job ? job.title : 'ประกาศงานนี้ถูกลบออกจากระบบแล้ว'}
                        </h3>

                        {job && (
                          <p className="mt-1 text-xs text-gray-500">
                            {CATEGORY_MAP[job.category].label} · จังหวัด {job.province} · งบประมาณ{' '}
                            <span className="font-semibold text-blue-900 tabular-nums">
                              {formatThaiCurrency(job.budget)}
                            </span>
                          </p>
                        )}

                        <div className="mt-3 flex items-start gap-2 rounded-xl bg-gray-50 px-3.5 py-2.5 text-sm text-gray-700">
                          <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                          <p className="leading-relaxed">
                            <span className="font-medium text-gray-500">ข้อเสนอที่ส่งไป: </span>
                            {app.message}
                          </p>
                        </div>

                        {job && (
                          <div
                            className={`mt-3 flex flex-wrap items-center gap-3 text-xs ${
                              isAccepted ? 'text-emerald-900' : 'text-gray-600'
                            }`}
                          >
                            <span>
                              ผู้ว่าจ้าง: <strong className="font-semibold">{job.customerName}</strong>
                            </span>
                            <a
                              href={`tel:${job.customerPhone.replace(/[^0-9+]/g, '')}`}
                              className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                                isAccepted
                                  ? 'text-emerald-800 underline underline-offset-2'
                                  : 'text-blue-900 hover:text-sky-700'
                              }`}
                            >
                              <Phone className="h-3.5 w-3.5" />
                              โทร {job.customerPhone}
                            </a>
                            {isAccepted && (
                              <span className="font-medium text-emerald-700">
                                กรุณาติดต่อลูกค้าเพื่อยืนยันวันเข้าหน้างาน
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-col lg:items-end">
                        {isAccepted &&
                          job &&
                          onOpenMilestone &&
                          (() => {
                            const milestone = milestones.find((m) => m.jobId === job.id);
                            const summary = milestone ? getMilestoneSummaryLabel(milestone) : null;
                            return (
                              <>
                                {summary && (
                                  <span
                                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-semibold ${summary.badgeClass}`}
                                  >
                                    <ShieldCheck className="h-3.5 w-3.5" />
                                    {summary.shortLabel}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onOpenMilestone(job)}
                                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
                                >
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  {milestone ? 'จัดการงวด 30/40/30' : 'ดูติดตามงาน 30/40/30'}
                                </button>
                              </>
                            );
                          })()}

                        {isAccepted &&
                          job &&
                          onOpenJobChat &&
                          (() => {
                            const unread =
                              chatRooms.find((r) => r.id === getJobChatRoomId(job.id))
                                ?.unreadByTechnician || 0;
                            return (
                              <button
                                type="button"
                                onClick={() => onOpenJobChat(job)}
                                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-300 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-900 transition-colors hover:bg-sky-100"
                              >
                                <MessageSquare className="h-3.5 w-3.5" />
                                แชตกับลูกค้า
                                {unread > 0 && (
                                  <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                                    {unread > 99 ? '99+' : unread}
                                  </span>
                                )}
                              </button>
                            );
                          })()}

                        {isAccepted &&
                          job &&
                          (() => {
                            const escrow = escrowPayments.find((e) => e.jobId === job.id);
                            if (!escrow || !onOpenEscrow) return null;
                            const meta = ESCROW_STATUS_META[escrow.status];
                            return (
                              <button
                                type="button"
                                onClick={() => onOpenEscrow(job)}
                                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                พักเงินเดิม ({meta.shortLabel})
                              </button>
                            );
                          })()}

                        {isAccepted &&
                          job &&
                          job.customerUid &&
                          (customerReviewByJobId[job.id] ? (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 tabular-nums">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                              รีวิวลูกค้าแล้ว {customerReviewByJobId[job.id].rating}/5
                            </span>
                          ) : (() => {
                            const milestone = milestones.find((m) => m.jobId === job.id);
                            const escrow = escrowPayments.find((e) => e.jobId === job.id);
                            const reviewUnlocked =
                              milestone?.overallStatus === 'completed' ||
                              milestone?.stage3.status === 'closed' ||
                              escrow?.status === 'completed';
                            if (!onOpenReviewCustomer) return null;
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
                                onClick={() => onOpenReviewCustomer(job)}
                                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-600"
                              >
                                <Star className="h-3.5 w-3.5 fill-white" />
                                ให้คะแนนลูกค้า
                              </button>
                            );
                          })())}

                        {isPending && onWithdrawApplication && (
                          <button
                            type="button"
                            onClick={() => setConfirmWithdrawApp(app)}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            ยกเลิกการสมัคร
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
                  {activeProfile.type === 'team'
                    ? `ทีมช่าง ${activeProfile.teamSize} คน`
                    : 'ช่างคนเดียว'}
                  )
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
      {/* Confirm Withdraw Application Modal */}
      {confirmWithdrawApp && onWithdrawApplication && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmWithdrawApp(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">ยืนยันการยกเลิกการสมัคร</h3>
            <p className="mt-2 text-sm text-gray-600">
              คุณต้องการยกเลิกใบสมัครในนาม &ldquo;{confirmWithdrawApp.technicianName}&rdquo; หรือไม่?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmWithdrawApp(null)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                ไม่ใช่
              </button>
              <button
                type="button"
                onClick={() => {
                  onWithdrawApplication(confirmWithdrawApp.id);
                  setConfirmWithdrawApp(null);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                ยืนยันยกเลิกการสมัคร
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
