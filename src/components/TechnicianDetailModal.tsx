import { useState } from 'react';
import {
  Award,
  BadgeCheck,
  Briefcase,
  Check,
  Copy,
  MapPin,
  Phone,
  Star,
  User,
  Users,
  X,
} from 'lucide-react';
import { CATEGORY_MAP } from '../data/seed';
import { computeRatingSummary, getTechnicianLevelMeta } from '../data/levels';
import { GeoPoint, Review, TechnicianProfile } from '../types';
import { getPrimaryCategory, getSecondaryCategories } from '../utils/kyc';
import {
  coversNationwide,
  formatDistanceKm,
  formatServiceRadiusLabel,
  haversineDistanceKm,
  resolveTechnicianLocation,
} from '../utils/location';
import { formatThaiDate } from '../utils/storage';
import { SmartImage } from './SmartImage';

interface TechnicianDetailModalProps {
  technician: TechnicianProfile | null;
  customerLocation?: GeoPoint | null;
  reviews?: Review[];
  onClose: () => void;
  onPhoneCopy?: (tech: TechnicianProfile) => void;
  onPhoneClick?: (tech: TechnicianProfile) => void;
}

export function TechnicianDetailModal({
  technician,
  customerLocation = null,
  reviews = [],
  onClose,
  onPhoneCopy,
  onPhoneClick,
}: TechnicianDetailModalProps) {
  const [copied, setCopied] = useState(false);

  if (!technician) return null;

  const isTeam = technician.type === 'team';
  const techLoc = customerLocation ? resolveTechnicianLocation(technician) : null;
  const distanceKm =
    customerLocation && techLoc ? haversineDistanceKm(customerLocation, techLoc.point) : null;
  const isNationwide = coversNationwide(technician);
  const isWithinServiceRadius =
    distanceKm !== null
      ? isNationwide ||
        (typeof technician.serviceRadiusKm === 'number' && technician.serviceRadiusKm > 0
          ? distanceKm <= technician.serviceRadiusKm
          : distanceKm <= 50)
      : false;

  const handleCopyPhone = async () => {
    try {
      await navigator.clipboard.writeText(technician.phone);
      setCopied(true);
      onPhoneCopy?.(technician);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      try {
        const tempInput = document.createElement('textarea');
        tempInput.value = technician.phone;
        tempInput.setAttribute('readonly', '');
        tempInput.style.position = 'absolute';
        tempInput.style.left = '-9999px';
        document.body.appendChild(tempInput);
        tempInput.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(tempInput);
        if (ok) {
          setCopied(true);
          onPhoneCopy?.(technician);
          setTimeout(() => setCopied(false), 2000);
        }
      } catch {
        setCopied(false);
      }
    }
  };

  const portfolioList = Array.isArray(technician.portfolio) ? technician.portfolio : [];
  const techReviews = reviews.filter(
    (r) => r.direction === 'customer_to_tech' && r.targetTechnicianId === technician.id
  );
  const ratingSummary = computeRatingSummary(techReviews);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tech-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white shadow-xl">
        {/* Top bar */}
        <div className="flex items-start justify-between border-b border-gray-200 px-6 py-5">
          <div className="flex min-w-0 items-start gap-4 pr-4">
            {technician.avatarUrl ? (
              <SmartImage
                src={technician.avatarUrl}
                alt={`รูปโปรไฟล์ ${technician.name}`}
                fallbackLabel={technician.name.charAt(0)}
                className="h-14 w-14 shrink-0 rounded-full border border-gray-200 object-cover sm:h-16 sm:w-16"
              />
            ) : (
              <div
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blue-900 text-xl font-bold text-white sm:h-16 sm:w-16"
                aria-hidden="true"
              >
                {technician.name.trim().charAt(0)}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold">
                <span
                  className={`inline-flex items-center gap-1 ${
                    isTeam ? 'text-blue-900' : 'text-sky-700'
                  }`}
                >
                  {isTeam ? <Users className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
                  {isTeam ? `ทีมช่าง ${technician.teamSize} คน` : 'ช่างคนเดียว'}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                    getTechnicianLevelMeta(technician.level).badgeClass
                  }`}
                >
                  <Award className="h-3 w-3 shrink-0" />
                  {getTechnicianLevelMeta(technician.level).shortLabel}{' '}
                  {getTechnicianLevelMeta(technician.level).name}
                </span>
                {ratingSummary.count > 0 && (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700 tabular-nums">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {ratingSummary.average.toFixed(1)}
                    <span className="font-normal text-gray-500">
                      ({ratingSummary.count} รีวิว)
                    </span>
                  </span>
                )}
                {technician.featured && (
                  <>
                    <span aria-hidden="true" className="text-gray-300">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 text-amber-700">
                      <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                      โปรไฟล์แนะนำ
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="text-gray-300">
                  ·
                </span>
                <span className="font-normal text-gray-500">
                  อัปเดต {formatThaiDate(technician.updatedAt)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="tech-detail-title"
                  className="text-xl font-bold text-slate-900 sm:text-2xl"
                >
                  {technician.name}
                </h2>
                {technician.kycStatus === 'approved' && (
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold ${
                      technician.kycEntityType === 'company'
                        ? 'border-indigo-200 bg-indigo-50 text-indigo-800'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    }`}
                  >
                    <BadgeCheck className="h-3.5 w-3.5" />
                    {technician.kycEntityType === 'company'
                      ? 'Verified Company'
                      : 'ยืนยันตัวตนแล้ว (Verified)'}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="inline-flex items-center rounded-md bg-blue-900/10 px-2 py-0.5 font-semibold text-blue-900">
                  สายงานหลัก (โควตา): {CATEGORY_MAP[getPrimaryCategory(technician)]?.label}
                </span>
                {getSecondaryCategories(technician).map((cat) => (
                  <span
                    key={cat}
                    className="inline-flex items-center rounded-md bg-gray-100 px-2 py-0.5 font-medium text-gray-700"
                  >
                    ทักษะเสริม: {CATEGORY_MAP[cat]?.shortLabel}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {/* Contact & Key Info */}
          <div className="grid grid-cols-1 gap-4 rounded-xl bg-gray-50 p-4 sm:grid-cols-3">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 text-sky-600 shrink-0" />
              <div>
                <p className="text-xs font-medium text-gray-500">พื้นที่ให้บริการ</p>
                <p className="mt-0.5 text-sm font-medium text-gray-900">{technician.serviceArea}</p>
                <p className="mt-0.5 text-xs text-gray-500">
                  {formatServiceRadiusLabel(technician.serviceRadiusKm)}
                </p>
                {distanceKm !== null && (
                  <p
                    className={`mt-1 text-xs font-semibold tabular-nums ${
                      isWithinServiceRadius ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    ห่างจากคุณ {formatDistanceKm(distanceKm, techLoc?.isApproximate)}
                    {isWithinServiceRadius ? ' · อยู่ในรัศมีบริการ' : ' · สอบถามค่าเดินทางเพิ่มได้'}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Briefcase className="mt-0.5 h-4 w-4 text-sky-600 shrink-0" />
              <div>
                <p className="text-xs font-medium text-gray-500">ประสบการณ์ทำงาน</p>
                <p className="mt-0.5 text-sm font-medium text-gray-900 tabular-nums">
                  {technician.experienceYears} ปี
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Phone className="mt-0.5 h-4 w-4 text-sky-600 shrink-0" />
              <div>
                <p className="text-xs font-medium text-gray-500">เบอร์โทรติดต่อ</p>
                <p className="mt-0.5 text-sm font-semibold text-blue-900 tabular-nums">
                  {technician.phone}
                </p>
                {technician.lineId && (
                  <p className="text-xs text-gray-600">LINE: {technician.lineId}</p>
                )}
              </div>
            </div>
          </div>

          {/* Bio */}
          <div>
            <h3 className="text-sm font-bold text-gray-900">แนะนำตัวและรายละเอียดบริการ</h3>
            <p className="mt-2 text-sm leading-relaxed text-gray-700">{technician.bio}</p>
          </div>

          {/* Portfolio */}
          <div>
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-bold text-gray-900">ตัวอย่างผลงานที่ผ่านมา</h3>
              <span className="text-xs text-gray-500 tabular-nums">
                {portfolioList.length} รายการ
              </span>
            </div>

            {portfolioList.length === 0 ? (
              <p className="mt-3 rounded-lg bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">
                ยังไม่มีรูปภาพผลงานที่เพิ่มไว้
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {portfolioList.map((item) => (
                  <div
                    key={item.id}
                    className="overflow-hidden rounded-lg border border-gray-200 bg-white"
                  >
                    <SmartImage
                      src={item.imageUrl}
                      alt={item.title}
                      fallbackLabel={item.title}
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <div className="p-3.5">
                      <p className="text-sm font-semibold text-gray-900">{item.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-gray-600">
                        {item.description}
                      </p>
                      <p className="mt-2 text-[11px] text-gray-400 tabular-nums">
                        ปีที่ดำเนินการ {item.completedYear}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Customer Reviews */}
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-bold text-gray-900">
                รีวิวและความคิดเห็นจากลูกค้า
              </h3>
              {ratingSummary.count > 0 ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 tabular-nums">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  เฉลี่ย {ratingSummary.average.toFixed(1)} / 5 ({ratingSummary.count} รีวิว)
                </span>
              ) : (
                <span className="text-xs text-gray-500">ยังไม่มีรีวิว</span>
              )}
            </div>

            {techReviews.length === 0 ? (
              <p className="mt-3 rounded-lg bg-gray-50 px-4 py-5 text-center text-sm text-gray-500">
                ยังไม่มีคะแนนรีวิวจากลูกค้าสำหรับช่างรายนี้
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {techReviews.map((review) => (
                  <div
                    key={review.id}
                    className="rounded-xl border border-gray-200 bg-gray-50/60 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {review.reviewerName}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-amber-500">
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <Star
                              key={idx}
                              className={`h-3.5 w-3.5 ${
                                idx < review.rating
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-gray-300'
                              }`}
                            />
                          ))}
                        </span>
                      </div>
                      <span className="text-[11px] text-gray-500">
                        {formatThaiDate(review.createdAt)}
                      </span>
                    </div>

                    {review.tags && review.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {review.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-sky-800 border border-sky-100"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {review.comment && (
                      <p className="mt-2 text-sm leading-relaxed text-gray-700">
                        {review.comment}
                      </p>
                    )}

                    <p className="mt-2 text-[11px] text-gray-400">
                      จากงาน: {review.jobTitle}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-3 border-t border-gray-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
            >
              ปิดหน้าต่าง
            </button>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleCopyPhone}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-blue-900 px-4 py-2.5 text-sm font-semibold text-blue-900 transition-colors hover:bg-blue-50 sm:flex-none"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                {copied ? 'คัดลอกเบอร์แล้ว' : 'คัดลอกเบอร์โทร'}
              </button>
              <a
                href={`tel:${technician.phone.replace(/-/g, '')}`}
                onClick={() => onPhoneClick?.(technician)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 sm:flex-none"
              >
                <Phone className="h-4 w-4" />
                โทรติดต่อช่าง
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
