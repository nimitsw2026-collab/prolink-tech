import { ChangeEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  Info,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { CATEGORIES, CATEGORY_MAP } from '../data/seed';
import {
  KycEntityType,
  KycExperienceRange,
  KycFileRef,
  KycSubmission,
  KycTeamSizeOption,
  KycWarrantyOption,
  TechnicianProfile,
  TradeCategory,
} from '../types';
import {
  KYC_BRAND_SUGGESTIONS,
  KYC_ENTITY_LABELS,
  KYC_EXPERIENCE_OPTIONS,
  KYC_TEAM_SIZE_OPTIONS,
  KYC_WARRANTY_OPTIONS,
  getKycExperienceLabel,
  getKycTeamSizeLabel,
  getKycWarrantyLabel,
  isSafeHttpUrl,
  isSafeKycAssetUrl,
  uploadKycFile,
} from '../utils/kyc';
import { formatThaiDate } from '../utils/storage';
import { CustomSelect } from './CustomSelect';

interface KycVerificationWizardProps {
  profile: TechnicianProfile;
  currentUserUid: string;
  existingSubmission: KycSubmission | null;
  onSubmitKyc: (payload: Omit<KycSubmission, 'id' | 'submittedAt' | 'updatedAt' | 'status'>) => Promise<boolean>;
  onNotify?: (text: string, tone?: 'success' | 'info' | 'warning') => void;
}

type KycStep = 1 | 2 | 3;

export function KycVerificationWizard({
  profile,
  currentUserUid,
  existingSubmission,
  onSubmitKyc,
  onNotify,
}: KycVerificationWizardProps) {
  const effectiveStatus = existingSubmission?.status || profile.kycStatus || 'none';
  const [isEditingForm, setIsEditingForm] = useState(
    effectiveStatus === 'none' || effectiveStatus === 'rejected'
  );
  const [step, setStep] = useState<KycStep>(1);

  // Step 1 state
  const [entityType, setEntityType] = useState<KycEntityType>(
    existingSubmission?.entityType || 'individual'
  );
  const [primaryCategory, setPrimaryCategory] = useState<TradeCategory>(
    existingSubmission?.primaryCategory || profile.primaryCategory || profile.categories[0] || 'network'
  );
  const [phone, setPhone] = useState(existingSubmission?.phone || profile.phone || '');
  const [lineId, setLineId] = useState(existingSubmission?.lineId || profile.lineId || '');
  const [pageUrl, setPageUrl] = useState(existingSubmission?.pageUrl || '');
  const [idCardFile, setIdCardFile] = useState<KycFileRef | undefined>(
    existingSubmission?.idCardFile
  );
  const [selfieWithIdFile, setSelfieWithIdFile] = useState<KycFileRef | undefined>(
    existingSubmission?.selfieWithIdFile
  );
  const [companyCertFile, setCompanyCertFile] = useState<KycFileRef | undefined>(
    existingSubmission?.companyCertFile
  );
  const [vatCertFile, setVatCertFile] = useState<KycFileRef | undefined>(
    existingSubmission?.vatCertFile
  );
  const [directorIdFile, setDirectorIdFile] = useState<KycFileRef | undefined>(
    existingSubmission?.directorIdFile
  );

  // Step 2 state
  const [toolPhotos, setToolPhotos] = useState<KycFileRef[]>(
    existingSubmission?.toolPhotos || []
  );
  const [portfolioPhotos, setPortfolioPhotos] = useState<KycFileRef[]>(
    existingSubmission?.portfolioPhotos || []
  );
  const [certificateFiles, setCertificateFiles] = useState<KycFileRef[]>(
    existingSubmission?.certificateFiles || []
  );

  // Step 3 state
  const [experienceRange, setExperienceRange] = useState<KycExperienceRange>(
    existingSubmission?.experienceRange || '1_3'
  );
  const [brandInput, setBrandInput] = useState('');
  const [preferredBrands, setPreferredBrands] = useState<string[]>(
    existingSubmission?.preferredBrands || []
  );
  const [teamSizeOption, setTeamSizeOption] = useState<KycTeamSizeOption>(
    existingSubmission?.teamSizeOption || (profile.type === 'team' ? 'small_2_3' : 'solo')
  );
  const [warrantyOption, setWarrantyOption] = useState<KycWarrantyOption>(
    existingSubmission?.warrantyOption || '6_months'
  );

  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [stepError, setStepError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!existingSubmission) return;
    setEntityType(existingSubmission.entityType);
    setPrimaryCategory(existingSubmission.primaryCategory);
    setPhone(existingSubmission.phone);
    setLineId(existingSubmission.lineId || '');
    setPageUrl(existingSubmission.pageUrl || '');
    setIdCardFile(existingSubmission.idCardFile);
    setSelfieWithIdFile(existingSubmission.selfieWithIdFile);
    setCompanyCertFile(existingSubmission.companyCertFile);
    setVatCertFile(existingSubmission.vatCertFile);
    setDirectorIdFile(existingSubmission.directorIdFile);
    setToolPhotos(existingSubmission.toolPhotos || []);
    setPortfolioPhotos(existingSubmission.portfolioPhotos || []);
    setCertificateFiles(existingSubmission.certificateFiles || []);
    setExperienceRange(existingSubmission.experienceRange);
    setPreferredBrands(existingSubmission.preferredBrands || []);
    setTeamSizeOption(existingSubmission.teamSizeOption);
    setWarrantyOption(existingSubmission.warrantyOption);
    setIsEditingForm(existingSubmission.status === 'rejected');
  }, [existingSubmission?.id, existingSubmission?.updatedAt]);

  const handleUploadSingle = async (
    key: string,
    file: File | undefined,
    allowPdf: boolean,
    onDone: (ref: KycFileRef) => void
  ) => {
    if (!file) return;
    setStepError('');
    setUploadingKey(key);
    setUploadProgress(0);
    try {
      const ref = await uploadKycFile({
        uid: currentUserUid,
        techId: profile.id,
        folder: key,
        file,
        allowPdf,
        onProgress: (pct) => setUploadProgress(pct),
      });
      onDone(ref);
      onNotify?.('อัปโหลดไฟล์เรียบร้อยแล้ว', 'success');
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดไฟล์ได้');
    } finally {
      setUploadingKey(null);
      setUploadProgress(0);
    }
  };

  const handleUploadMulti = async (
    key: string,
    files: FileList | null,
    allowPdf: boolean,
    maxCount: number,
    currentList: KycFileRef[],
    setter: (next: KycFileRef[]) => void
  ) => {
    if (!files || files.length === 0) return;
    const remaining = maxCount - currentList.length;
    if (remaining <= 0) {
      setStepError(`อัปโหลดได้สูงสุด ${maxCount} ไฟล์ในหัวข้อนี้`);
      return;
    }
    const picked = Array.from(files).slice(0, remaining);
    setStepError('');
    setUploadingKey(key);
    const uploaded: KycFileRef[] = [];
    try {
      for (let i = 0; i < picked.length; i += 1) {
        setUploadProgress(Math.round((i / picked.length) * 100));
        const ref = await uploadKycFile({
          uid: currentUserUid,
          techId: profile.id,
          folder: `${key}_${i}`,
          file: picked[i],
          allowPdf,
          onProgress: (pct) => {
            const overall = Math.round(((i + pct / 100) / picked.length) * 100);
            setUploadProgress(overall);
          },
        });
        uploaded.push(ref);
      }
      setter([...currentList, ...uploaded]);
      onNotify?.(`อัปโหลดเพิ่ม ${uploaded.length} ไฟล์เรียบร้อยแล้ว`, 'success');
    } catch (err) {
      if (uploaded.length > 0) {
        setter([...currentList, ...uploaded]);
      }
      setStepError(err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดบางไฟล์ได้');
    } finally {
      setUploadingKey(null);
      setUploadProgress(0);
    }
  };

  const addBrandTag = (raw: string) => {
    const tokens = raw
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0 && t.length <= 40);
    if (tokens.length === 0) return;
    setPreferredBrands((prev) => {
      const next = [...prev];
      tokens.forEach((tok) => {
        if (!next.some((b) => b.toLowerCase() === tok.toLowerCase()) && next.length < 15) {
          next.push(tok);
        }
      });
      return next;
    });
    setBrandInput('');
  };

  const validateStep1 = (): boolean => {
    if (entityType === 'individual') {
      if (!idCardFile) {
        setStepError('กรุณาอัปโหลดรูปบัตรประชาชน (สามารถขีดคร่อมและปิดบังศาสนา/หมู่เลือดได้)');
        return false;
      }
      if (!selfieWithIdFile) {
        setStepError('กรุณาอัปโหลดรูปถ่ายเซลฟี่คู่กับบัตรประชาชน');
        return false;
      }
    } else {
      if (!companyCertFile) {
        setStepError('กรุณาอัปโหลดหนังสือรับรองบริษัท (ไม่เกิน 6 เดือน)');
        return false;
      }
      if (!directorIdFile) {
        setStepError('กรุณาอัปโหลดบัตรประชาชนกรรมการผู้มีอำนาจ');
        return false;
      }
    }
    if (!phone.trim() || phone.replace(/[^0-9]/g, '').length < 9) {
      setStepError('กรุณากรอกเบอร์โทรศัพท์ที่ติดต่อได้ให้ถูกต้อง');
      return false;
    }
    if (pageUrl.trim() && !isSafeHttpUrl(pageUrl.trim())) {
      setStepError('ลิงก์เพจร้าน/บริษัทต้องขึ้นต้นด้วย https:// หรือ http://');
      return false;
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    if (toolPhotos.length < 1) {
      setStepError('กรุณาอัปโหลดรูปถ่ายเครื่องมือ/อุปกรณ์ประจำตัวอย่างน้อย 1 รูป');
      return false;
    }
    if (portfolioPhotos.length < 3) {
      setStepError(`กรุณาอัปโหลดรูปถ่ายผลงานจริง (ก่อน-ระหว่าง-หลังทำ) อย่างน้อย 3 รูป (ปัจจุบันมี ${portfolioPhotos.length} รูป)`);
      return false;
    }
    return true;
  };

  const handleNext = () => {
    setStepError('');
    if (step === 1 && !validateStep1()) return;
    if (step === 2 && !validateStep2()) return;
    setStep((curr) => (curr < 3 ? ((curr + 1) as KycStep) : curr));
    window.scrollTo({ top: 120, behavior: 'smooth' });
  };

  const handleSubmitAll = async () => {
    setStepError('');
    if (!validateStep1()) {
      setStep(1);
      return;
    }
    if (!validateStep2()) {
      setStep(2);
      return;
    }
    setIsSubmitting(true);
    try {
      const ok = await onSubmitKyc({
        techId: profile.id,
        techName: profile.name,
        ownerUid: currentUserUid,
        entityType,
        primaryCategory,
        serviceArea: profile.serviceArea,
        baseProvince: profile.baseProvince,
        baseDistrict: profile.baseDistrict,
        phone: phone.trim(),
        lineId: lineId.trim() || undefined,
        pageUrl: pageUrl.trim() || undefined,
        idCardFile: entityType === 'individual' ? idCardFile : undefined,
        selfieWithIdFile: entityType === 'individual' ? selfieWithIdFile : undefined,
        companyCertFile: entityType === 'company' ? companyCertFile : undefined,
        vatCertFile: entityType === 'company' ? vatCertFile : undefined,
        directorIdFile: entityType === 'company' ? directorIdFile : undefined,
        toolPhotos,
        portfolioPhotos,
        certificateFiles,
        experienceRange,
        preferredBrands,
        teamSizeOption,
        warrantyOption,
      });
      if (ok) {
        setIsEditingForm(false);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const primaryOptions = (profile.categories.length > 0 ? profile.categories : CATEGORIES.map((c) => c.id)).map(
    (catId) => ({
      value: catId,
      label: CATEGORY_MAP[catId].label,
      sublabel: 'นับโควตาหลัก 1 สายงาน',
    })
  );

  // Status Summary Screen when pending or approved (and not actively editing)
  if (!isEditingForm && (effectiveStatus === 'pending' || effectiveStatus === 'approved')) {
    const isCompany = (existingSubmission?.entityType || profile.kycEntityType) === 'company';
    return (
      <div className="mt-6 space-y-5 pb-24 md:pb-0">
        {effectiveStatus === 'approved' ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 shadow-xs">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <BadgeCheck className="h-7 w-7" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-emerald-950">
                    {isCompany
                      ? 'Verified Company · ยืนยันตัวตนนิติบุคคลเรียบร้อยแล้ว'
                      : 'ยืนยันตัวตนแล้ว (Verified)'}
                  </h2>
                  <p className="mt-1 text-sm text-emerald-800">
                    โปรไฟล์ของคุณได้รับป้ายยืนยันตัวตนบนการ์ดช่างและหน้าโปรไฟล์ รวมถึงถูกนับรวมในโควตาหลักแล้ว
                  </p>
                  <p className="mt-2 text-xs text-emerald-900">
                    สายงานหลัก (นับโควตา 1 สายงาน):{' '}
                    <strong>
                      {CATEGORY_MAP[existingSubmission?.primaryCategory || profile.primaryCategory || profile.categories[0]].label}
                    </strong>
                    {existingSubmission?.reviewedAt && (
                      <span className="ml-2 text-emerald-700">
                        · อนุมัติเมื่อ {formatThaiDate(existingSubmission.reviewedAt)}
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingForm(true)}
                className="shrink-0 self-start rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                อัปเดตเอกสารเพิ่มเติม
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 shadow-xs">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                  <Clock className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-amber-950">
                    อยู่ระหว่างการตรวจสอบโดยทีมงาน
                  </h2>
                  <p className="mt-1 text-sm text-amber-800">
                    เราได้รับเอกสารยืนยันตัวตนและผลงานของคุณเรียบร้อยแล้ว ทีมงานจะตรวจสอบความถูกต้องและแจ้งผลภายในหน้านี้ครับ
                  </p>
                  {existingSubmission?.submittedAt && (
                    <p className="mt-2 text-xs font-medium text-amber-900">
                      ส่งเอกสารเมื่อ {formatThaiDate(existingSubmission.submittedAt)} · รูปแบบ:{' '}
                      {KYC_ENTITY_LABELS[existingSubmission.entityType]}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingForm(true)}
                className="shrink-0 self-start rounded-xl border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                แก้ไขเอกสารที่ส่ง
              </button>
            </div>
          </div>
        )}

        {existingSubmission && (
          <div className="rounded-2xl border border-gray-200 bg-white p-5 text-sm shadow-xs sm:p-6">
            <h3 className="text-sm font-bold text-slate-900">สรุปข้อมูลที่ยื่นยืนยันตัวตน</h3>
            <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl bg-gray-50 p-3">
                <p className="text-gray-500">ประเภทผู้สมัคร</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {KYC_ENTITY_LABELS[existingSubmission.entityType]}
                </p>
              </div>
              <div className="rounded-xl bg-gray-50 p-3">
                <p className="text-gray-500">ประสบการณ์</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {getKycExperienceLabel(existingSubmission.experienceRange)}
                </p>
              </div>
              <div className="rounded-xl bg-gray-50 p-3">
                <p className="text-gray-500">ขนาดทีมงาน</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {getKycTeamSizeLabel(existingSubmission.teamSizeOption)}
                </p>
              </div>
              <div className="rounded-xl bg-gray-50 p-3">
                <p className="text-gray-500">รับประกันงานติดตั้ง</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {getKycWarrantyLabel(existingSubmission.warrantyOption)}
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-gray-600">
              <span>รูปเครื่องมือ: {existingSubmission.toolPhotos.length} รูป</span>
              <span>รูปผลงานจริง: {existingSubmission.portfolioPhotos.length} รูป</span>
              <span>ใบรับรอง/ใบอบรม: {existingSubmission.certificateFiles.length} ไฟล์</span>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-5 pb-24 md:pb-0">
      {/* Rejected Banner */}
      {effectiveStatus === 'rejected' && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div>
              <p className="font-bold">เอกสารไม่ผ่านการตรวจสอบ / ขอข้อมูลเพิ่มเติม</p>
              <p className="mt-1 text-xs leading-relaxed text-red-800">
                เหตุผลจากแอดมิน:{' '}
                <strong>
                  {existingSubmission?.rejectionReason ||
                    profile.kycRejectionReason ||
                    'กรุณาตรวจสอบความชัดเจนของเอกสารและส่งใหม่อีกครั้ง'}
                </strong>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Header & Stepper */}
      <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E3A8A]">
              <ShieldCheck className="h-4 w-4" />
              <span>ยืนยันตัวตนช่าง (KYC & Portfolio Verification)</span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900 sm:text-xl">
              ยกระดับโปรไฟล์ &ldquo;{profile.name}&rdquo; สู่ช่างที่ผ่านการตรวจสอบ
            </h2>
            <p className="mt-1 text-xs text-gray-600">
              เอกสารส่วนบุคคลจะถูกเก็บอย่างปลอดภัย เห็นได้เฉพาะคุณและแอดมินเท่านั้น (PDPA-Friendly)
            </p>
          </div>
          {existingSubmission && effectiveStatus !== 'rejected' && (
            <button
              type="button"
              onClick={() => setIsEditingForm(false)}
              className="shrink-0 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              ยกเลิก
            </button>
          )}
        </div>

        {/* 3-Step Indicator */}
        <div className="mt-5 grid grid-cols-3 gap-2">
          {(
            [
              { num: 1, title: '1. ยืนยันตัวตน', icon: UserCheck },
              { num: 2, title: '2. หลักฐานฝีมือ', icon: Wrench },
              { num: 3, title: '3. ข้อมูลเทคนิค', icon: FileText },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const isCurrent = step === item.num;
            const isDone = step > item.num;
            return (
              <button
                key={item.num}
                type="button"
                onClick={() => {
                  setStepError('');
                  setStep(item.num);
                }}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-center transition-colors sm:flex-row sm:gap-2 sm:py-3 ${
                  isCurrent
                    ? 'border-blue-900 bg-blue-900 text-white'
                    : isDone
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100'
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <Icon className="h-4 w-4 shrink-0" />
                )}
                <span className="text-[11px] font-semibold leading-tight sm:text-xs">
                  {item.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Upload Progress Banner */}
      {uploadingKey && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-blue-900">
          <div className="flex items-center justify-between font-semibold">
            <span>กำลังอัปโหลดไฟล์ไปยังพื้นที่เก็บปลอดภัย...</span>
            <span className="tabular-nums">{uploadProgress}%</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-sky-200">
            <div
              className="h-full rounded-full bg-[#1E3A8A] transition-all"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {stepError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          {stepError}
        </div>
      )}

      {/* Step 1: Identity */}
      {step === 1 && (
        <div className="space-y-5 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-xs sm:p-6">
          <div>
            <p className="text-sm font-bold text-slate-900">เลือกรูปแบบการสมัครยืนยันตัวตน</p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setEntityType('individual')}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                  entityType === 'individual'
                    ? 'border-blue-900 bg-blue-50/70 ring-1 ring-blue-900'
                    : 'border-gray-200 bg-white hover:bg-gray-50'
                }`}
              >
                <UserCheck
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    entityType === 'individual' ? 'text-blue-900' : 'text-gray-400'
                  }`}
                />
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    บุคคลธรรมดา / ทีมช่างอิสระ
                  </p>
                  <p className="mt-0.5 text-xs text-gray-600">
                    ใช้บัตรประชาชน + รูปเซลฟี่คู่บัตร (ได้ป้าย Verified)
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setEntityType('company')}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                  entityType === 'company'
                    ? 'border-blue-900 bg-blue-50/70 ring-1 ring-blue-900'
                    : 'border-gray-200 bg-white hover:bg-gray-50'
                }`}
              >
                <Building2
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    entityType === 'company' ? 'text-blue-900' : 'text-gray-400'
                  }`}
                />
                <div>
                  <p className="text-sm font-bold text-slate-900">นิติบุคคล (หจก./บริษัท)</p>
                  <p className="mt-0.5 text-xs text-gray-600">
                    ใช้หนังสือรับรองบริษัท + บัตรกรรมการ (ได้ป้าย Verified Company)
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* PDPA Guidance */}
          <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs leading-relaxed text-sky-950">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
              <p>
                <strong>คำแนะนำ PDPA:</strong> สามารถขีดคร่อมข้อความ{' '}
                <strong>&ldquo;ใช้สำหรับยืนยันตัวตนกับ ProLink-Tech เท่านั้น&rdquo;</strong>{' '}
                และปิดบังข้อมูลศาสนา/หมู่เลือดได้
              </p>
            </div>
          </div>

          {entityType === 'individual' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SingleUploadCard
                title="รูปบัตรประชาชน *"
                hint="เห็นชื่อ-นามสกุล เลขบัตร และใบหน้าชัดเจน"
                file={idCardFile}
                disabled={Boolean(uploadingKey)}
                onPick={(f) => handleUploadSingle('id_card', f, false, setIdCardFile)}
                onRemove={() => setIdCardFile(undefined)}
              />
              <SingleUploadCard
                title="รูปถ่ายเซลฟี่คู่กับบัตรประชาชน *"
                hint="ถือบัตรข้างใบหน้าให้เห็นชัดเจนทั้งใบหน้าและบัตร"
                file={selfieWithIdFile}
                disabled={Boolean(uploadingKey)}
                onPick={(f) => handleUploadSingle('selfie_id', f, false, setSelfieWithIdFile)}
                onRemove={() => setSelfieWithIdFile(undefined)}
                icon="camera"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <SingleUploadCard
                title="หนังสือรับรองบริษัท (ไม่เกิน 6 เดือน) *"
                hint="รองรับรูปภาพหรือ PDF"
                file={companyCertFile}
                accept="image/jpeg,image/png,image/webp,application/pdf"
                disabled={Boolean(uploadingKey)}
                onPick={(f) => handleUploadSingle('company_cert', f, true, setCompanyCertFile)}
                onRemove={() => setCompanyCertFile(undefined)}
              />
              <SingleUploadCard
                title="ภ.พ.20 (ไม่บังคับ)"
                hint="รองรับรูปภาพหรือ PDF"
                file={vatCertFile}
                accept="image/jpeg,image/png,image/webp,application/pdf"
                disabled={Boolean(uploadingKey)}
                onPick={(f) => handleUploadSingle('vat_cert', f, true, setVatCertFile)}
                onRemove={() => setVatCertFile(undefined)}
              />
              <SingleUploadCard
                title="บัตรประชาชนกรรมการผู้มีอำนาจ *"
                hint="ขีดคร่อมและปิดศาสนา/หมู่เลือดได้"
                file={directorIdFile}
                disabled={Boolean(uploadingKey)}
                onPick={(f) => handleUploadSingle('director_id', f, false, setDirectorIdFile)}
                onRemove={() => setDirectorIdFile(undefined)}
              />
            </div>
          )}

          {/* Primary quota trade & contact info */}
          <div className="grid grid-cols-1 gap-4 border-t border-gray-100 pt-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="kyc-primary-category"
                className="block text-xs font-semibold text-gray-800"
              >
                สายงานหลักสำหรับนับโควตาพื้นที่ (1 คนกินโควตาหลักเพียง 1 สายงาน) *
              </label>
              <CustomSelect
                id="kyc-primary-category"
                sheetTitle="เลือกสายงานหลัก (นับโควตา)"
                value={primaryCategory}
                options={primaryOptions}
                onChange={(val) => setPrimaryCategory(val as TradeCategory)}
                className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-sky-600 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-gray-500">
                สายงานอื่นๆ ที่ได้รับจากการอัปเกรด Level จะแสดงเป็น &ldquo;ทักษะเสริม&rdquo; โดยไม่เบียดโควตาหลักในเขต/อำเภอนั้น
              </p>
            </div>

            <div>
              <label htmlFor="kyc-phone" className="block text-xs font-semibold text-gray-800">
                เบอร์โทรศัพท์ที่ติดต่อได้ *
              </label>
              <input
                id="kyc-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08x-xxx-xxxx"
                className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="kyc-line" className="block text-xs font-semibold text-gray-800">
                LINE ID
              </label>
              <input
                id="kyc-line"
                type="text"
                value={lineId}
                onChange={(e) => setLineId(e.target.value)}
                placeholder="@lineid หรือ lineid"
                className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="kyc-page" className="block text-xs font-semibold text-gray-800">
                ลิงก์เพจร้าน / เว็บไซต์บริษัท (ถ้ามี)
              </label>
              <input
                id="kyc-page"
                type="url"
                value={pageUrl}
                onChange={(e) => setPageUrl(e.target.value)}
                placeholder="https://facebook.com/yourshop หรือ https://yourcompany.com"
                className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* Step 2: Skill Evidence */}
      {step === 2 && (
        <div className="space-y-6 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-xs sm:p-6">
          {/* Tools */}
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  1) รูปถ่ายเครื่องมือ / อุปกรณ์ประจำตัว *
                </h3>
                <p className="mt-0.5 text-xs text-gray-600">
                  เช่น Fusion Splicer, OTDR, CCTV Tester, แคลมป์มิเตอร์ (บังคับอย่างน้อย 1–2 รูป · สูงสุด 4 รูป)
                </p>
              </div>
              <span
                className={`text-xs font-bold tabular-nums ${
                  toolPhotos.length >= 1 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {toolPhotos.length}/4 รูป
              </span>
            </div>
            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
              เคล็ดลับ: แนะนำให้ถ่ายรูปเครื่องมือคู่กับป้ายชื่อร้าน/เบอร์โทร หรือหน้างานจริงเพื่อป้องกันการคัดลอกรูปภาพจากอินเทอร์เน็ต
            </p>
            <MultiUploadGrid
              items={toolPhotos}
              maxCount={4}
              accept="image/jpeg,image/png,image/webp"
              disabled={Boolean(uploadingKey)}
              buttonLabel="เพิ่มรูปเครื่องมือ"
              onPick={(files) =>
                handleUploadMulti('tool', files, false, 4, toolPhotos, setToolPhotos)
              }
              onRemove={(idx) => setToolPhotos((prev) => prev.filter((_, i) => i !== idx))}
            />
          </div>

          {/* Portfolio */}
          <div className="border-t border-gray-100 pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  2) รูปถ่ายผลงานจริง (ก่อน-ระหว่าง-หลังทำ) *
                </h3>
                <p className="mt-0.5 text-xs text-gray-600">
                  บังคับอัปโหลดอย่างน้อย <strong>3 รูป</strong> (สูงสุด 6 รูป) เพื่อพิสูจน์ฝีมือการติดตั้งจริง
                </p>
              </div>
              <span
                className={`text-xs font-bold tabular-nums ${
                  portfolioPhotos.length >= 3 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {portfolioPhotos.length}/6 รูป {portfolioPhotos.length < 3 ? '(ขาดอีก ' + (3 - portfolioPhotos.length) + ')' : ''}
              </span>
            </div>
            <MultiUploadGrid
              items={portfolioPhotos}
              maxCount={6}
              accept="image/jpeg,image/png,image/webp"
              disabled={Boolean(uploadingKey)}
              buttonLabel="เพิ่มรูปผลงานจริง"
              onPick={(files) =>
                handleUploadMulti('portfolio', files, false, 6, portfolioPhotos, setPortfolioPhotos)
              }
              onRemove={(idx) => setPortfolioPhotos((prev) => prev.filter((_, i) => i !== idx))}
            />
          </div>

          {/* Certificates */}
          <div className="border-t border-gray-100 pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  3) เอกสารรับรองวิชาชีพ / ใบอบรม (ไม่บังคับ)
                </h3>
                <p className="mt-0.5 text-xs text-gray-600">
                  เช่น ใบรับรองช่างไฟฟ้าภายในอาคาร, MikroTik, Hikvision, Dahua, ZKTeco, SMA (รองรับรูปภาพ/PDF สูงสุด 4 ไฟล์)
                </p>
              </div>
              <span className="text-xs font-semibold text-gray-500 tabular-nums">
                {certificateFiles.length}/4 ไฟล์
              </span>
            </div>
            <MultiUploadGrid
              items={certificateFiles}
              maxCount={4}
              accept="image/jpeg,image/png,image/webp,application/pdf"
              disabled={Boolean(uploadingKey)}
              buttonLabel="เพิ่มใบรับรอง / ใบอบรม"
              onPick={(files) =>
                handleUploadMulti('cert', files, true, 4, certificateFiles, setCertificateFiles)
              }
              onRemove={(idx) => setCertificateFiles((prev) => prev.filter((_, i) => i !== idx))}
            />
          </div>
        </div>
      )}

      {/* Step 3: Technical Info */}
      {step === 3 && (
        <div className="space-y-5 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-xs sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="kyc-exp" className="block text-xs font-semibold text-gray-800">
                ประสบการณ์ในสายงาน *
              </label>
              <CustomSelect
                id="kyc-exp"
                sheetTitle="ประสบการณ์ในสายงาน"
                value={experienceRange}
                options={KYC_EXPERIENCE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
                onChange={(val) => setExperienceRange(val as KycExperienceRange)}
                className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="kyc-team" className="block text-xs font-semibold text-gray-800">
                ขนาดทีมงาน *
              </label>
              <CustomSelect
                id="kyc-team"
                sheetTitle="ขนาดทีมงาน"
                value={teamSizeOption}
                options={KYC_TEAM_SIZE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
                onChange={(val) => setTeamSizeOption(val as KycTeamSizeOption)}
                className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="kyc-warranty" className="block text-xs font-semibold text-gray-800">
                ระยะเวลารับประกันงานติดตั้ง *
              </label>
              <CustomSelect
                id="kyc-warranty"
                sheetTitle="ระยะเวลารับประกันงานติดตั้ง"
                value={warrantyOption}
                options={KYC_WARRANTY_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
                onChange={(val) => setWarrantyOption(val as KycWarrantyOption)}
                className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="border-t border-gray-100 pt-5">
            <label htmlFor="kyc-brands" className="block text-xs font-semibold text-gray-800">
              ยี่ห้ออุปกรณ์ที่ถนัด (พิมพ์แล้วกด Enter หรือเลือกจากด้านล่าง)
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="kyc-brands"
                type="text"
                value={brandInput}
                onChange={(e) => setBrandInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    addBrandTag(brandInput);
                  }
                }}
                placeholder="เช่น MikroTik, Hikvision, Huawei..."
                className="flex-1 rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-sky-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => addBrandTag(brandInput)}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-sky-50 px-4 py-2 text-xs font-semibold text-blue-900 hover:bg-sky-100"
              >
                <Plus className="h-4 w-4" />
                เพิ่ม
              </button>
            </div>

            {preferredBrands.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {preferredBrands.map((brand) => (
                  <span
                    key={brand}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-2.5 py-1 text-xs font-medium text-white"
                  >
                    {brand}
                    <button
                      type="button"
                      onClick={() =>
                        setPreferredBrands((prev) => prev.filter((b) => b !== brand))
                      }
                      aria-label={`ลบ ${brand}`}
                      className="text-blue-200 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="mt-3 flex flex-wrap gap-1.5">
              {KYC_BRAND_SUGGESTIONS.filter(
                (b) => !preferredBrands.some((p) => p.toLowerCase() === b.toLowerCase())
              )
                .slice(0, 12)
                .map((brand) => (
                  <button
                    key={brand}
                    type="button"
                    onClick={() => addBrandTag(brand)}
                    className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-medium text-gray-700 hover:border-sky-300 hover:bg-sky-50 hover:text-blue-900"
                  >
                    + {brand}
                  </button>
                ))}
            </div>
          </div>

          {/* Pre-submit checklist summary */}
          <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 text-xs text-gray-700">
            <p className="font-bold text-slate-900">ตรวจสอบความครบถ้วนก่อนส่ง</p>
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <p>• รูปแบบ: <strong>{KYC_ENTITY_LABELS[entityType]}</strong></p>
              <p>• สายงานหลัก (โควตา): <strong>{CATEGORY_MAP[primaryCategory].label}</strong></p>
              <p>• รูปเครื่องมือ: <strong>{toolPhotos.length} รูป</strong></p>
              <p>• รูปผลงานจริง: <strong>{portfolioPhotos.length} รูป</strong></p>
              <p>• ใบรับรอง/ใบอบรม: <strong>{certificateFiles.length} ไฟล์</strong></p>
              <p>• ยี่ห้อที่ถนัด: <strong>{preferredBrands.length} ยี่ห้อ</strong></p>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          disabled={step === 1}
          onClick={() => {
            setStepError('');
            setStep((curr) => (curr > 1 ? ((curr - 1) as KycStep) : curr));
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowLeft className="h-4 w-4" />
          ย้อนกลับ
        </button>

        {step < 3 ? (
          <button
            type="button"
            disabled={Boolean(uploadingKey)}
            onClick={handleNext}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            ถัดไป
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            disabled={Boolean(uploadingKey) || isSubmitting}
            onClick={handleSubmitAll}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {isSubmitting ? 'กำลังส่งข้อมูล...' : 'ส่งข้อมูลยืนยันตัวตน'}
          </button>
        )}
      </div>
    </div>
  );
}

function SingleUploadCard({
  title,
  hint,
  file,
  accept = 'image/jpeg,image/png,image/webp',
  disabled,
  icon = 'upload',
  onPick,
  onRemove,
}: {
  title: string;
  hint: string;
  file?: KycFileRef;
  accept?: string;
  disabled?: boolean;
  icon?: 'upload' | 'camera';
  onPick: (file: File | undefined) => void;
  onRemove: () => void;
}) {
  const isPdf = file?.contentType === 'application/pdf';
  const Icon = icon === 'camera' ? Camera : Upload;

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    onPick(picked);
  };

  return (
    <div className="flex flex-col rounded-xl border border-gray-200 bg-gray-50/50 p-3.5">
      <p className="text-xs font-bold text-slate-900">{title}</p>
      <p className="mt-0.5 text-[11px] text-gray-500">{hint}</p>

      {file && isSafeKycAssetUrl(file.url) ? (
        <div className="relative mt-3 overflow-hidden rounded-lg border border-gray-200 bg-white">
          {isPdf ? (
            <div className="flex h-32 flex-col items-center justify-center gap-1.5 p-3 text-center">
              <FileText className="h-8 w-8 text-blue-900" />
              <p className="line-clamp-2 text-[11px] font-medium text-slate-800">{file.name}</p>
            </div>
          ) : (
            <img
              src={file.url}
              alt={title}
              className="h-32 w-full object-cover"
            />
          )}
          <div className="flex items-center justify-between border-t border-gray-100 bg-white px-2.5 py-1.5">
            <label className="cursor-pointer text-[11px] font-semibold text-sky-700 hover:text-sky-800">
              เปลี่ยนไฟล์
              <input
                type="file"
                accept={accept}
                disabled={disabled}
                className="sr-only"
                onChange={handleChange}
              />
            </label>
            <button
              type="button"
              onClick={onRemove}
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-red-600 hover:text-red-700"
            >
              <Trash2 className="h-3 w-3" />
              ลบ
            </button>
          </div>
        </div>
      ) : (
        <label
          className={`mt-3 flex h-32 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-gray-300 bg-white p-3 text-center transition-colors ${
            disabled
              ? 'cursor-not-allowed opacity-60'
              : 'hover:border-sky-500 hover:bg-sky-50/40'
          }`}
        >
          <Icon className="h-6 w-6 text-sky-600" />
          <span className="text-xs font-semibold text-slate-700">แตะเพื่ออัปโหลดไฟล์</span>
          <input
            type="file"
            accept={accept}
            disabled={disabled}
            className="sr-only"
            onChange={handleChange}
          />
        </label>
      )}
    </div>
  );
}

function MultiUploadGrid({
  items,
  maxCount,
  accept,
  disabled,
  buttonLabel,
  onPick,
  onRemove,
}: {
  items: KycFileRef[];
  maxCount: number;
  accept: string;
  disabled?: boolean;
  buttonLabel: string;
  onPick: (files: FileList | null) => void;
  onRemove: (idx: number) => void;
}) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files;
    onPick(picked);
    e.target.value = '';
  };

  return (
    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      {items.map((item, idx) => (
        <div
          key={`${item.path}-${idx}`}
          className="group relative overflow-hidden rounded-xl border border-gray-200 bg-white"
        >
          {item.contentType === 'application/pdf' ? (
            <div className="flex aspect-[4/3] flex-col items-center justify-center gap-1 p-2 text-center">
              <FileText className="h-7 w-7 text-blue-900" />
              <span className="line-clamp-2 text-[10px] font-medium text-gray-700">
                {item.name}
              </span>
            </div>
          ) : isSafeKycAssetUrl(item.url) ? (
            <img
              src={item.url}
              alt={item.name}
              className="aspect-[4/3] w-full object-cover"
            />
          ) : null}
          <button
            type="button"
            onClick={() => onRemove(idx)}
            aria-label="ลบไฟล์"
            className="absolute right-1.5 top-1.5 rounded-full bg-slate-900/75 p-1 text-white transition-colors hover:bg-red-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}

      {items.length < maxCount && (
        <label
          className={`flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-gray-300 bg-gray-50 p-3 text-center transition-colors ${
            disabled
              ? 'cursor-not-allowed opacity-60'
              : 'hover:border-sky-500 hover:bg-sky-50/50'
          }`}
        >
          <Plus className="h-5 w-5 text-sky-600" />
          <span className="text-[11px] font-semibold text-slate-700">{buttonLabel}</span>
          <input
            type="file"
            multiple
            accept={accept}
            disabled={disabled}
            className="sr-only"
            onChange={handleChange}
          />
        </label>
      )}
    </div>
  );
}
