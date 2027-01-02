import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import { CATEGORY_MAP } from '../data/seed';
import { KycFileRef, KycStatus, KycSubmission } from '../types';
import {
  KYC_ENTITY_LABELS,
  KYC_STATUS_META,
  getKycExperienceLabel,
  getKycTeamSizeLabel,
  getKycWarrantyLabel,
  isSafeHttpUrl,
  isSafeKycAssetUrl,
} from '../utils/kyc';
import { formatThaiDate } from '../utils/storage';

interface AdminKycPanelProps {
  submissions: KycSubmission[];
  onApprove: (submission: KycSubmission) => Promise<boolean>;
  onReject: (submission: KycSubmission, reason: string) => Promise<boolean>;
}

export function AdminKycPanel({ submissions, onApprove, onReject }: AdminKycPanelProps) {
  const [filter, setFilter] = useState<'all' | KycStatus>('pending');
  const [reviewing, setReviewing] = useState<KycSubmission | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [busy, setBusy] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    submissions.forEach((s) => {
      if (s.status === 'pending') pending += 1;
      else if (s.status === 'approved') approved += 1;
      else if (s.status === 'rejected') rejected += 1;
    });
    return { pending, approved, rejected, total: submissions.length };
  }, [submissions]);

  const filtered = useMemo(() => {
    if (filter === 'all') return submissions;
    return submissions.filter((s) => s.status === filter);
  }, [submissions, filter]);

  useEffect(() => {
    if (!reviewing && !lightboxUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxUrl) setLightboxUrl(null);
        else setReviewing(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reviewing, lightboxUrl]);

  const handleOpenReview = (sub: KycSubmission) => {
    setReviewing(sub);
    setRejectOpen(false);
    setRejectReason(sub.rejectionReason || '');
    setRejectError('');
  };

  const handleApproveClick = async () => {
    if (!reviewing) return;
    setBusy(true);
    try {
      const ok = await onApprove(reviewing);
      if (ok) {
        setReviewing(null);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRejectConfirm = async () => {
    if (!reviewing) return;
    if (!rejectReason.trim()) {
      setRejectError('กรุณาระบุเหตุผลหรือสิ่งที่ต้องการให้ช่างแก้ไขเพิ่มเติม');
      return;
    }
    setRejectError('');
    setBusy(true);
    try {
      const ok = await onReject(reviewing, rejectReason.trim());
      if (ok) {
        setReviewing(null);
        setRejectOpen(false);
        setRejectReason('');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-8 overflow-hidden rounded-xl border border-gray-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-gray-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              ตรวจสอบยืนยันตัวตนช่าง (KYC Review Panel)
            </h2>
            <p className="text-xs text-gray-500">
              ตรวจเอกสารบัตรประชาชน รูปเครื่องมือ ผลงานจริง 3 งาน และอนุมัติป้าย Verified / โควตาหลัก 1 สายงาน
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-gray-100 p-1">
          {(
            [
              { id: 'pending', label: `รอตรวจสอบ (${counts.pending})` },
              { id: 'approved', label: `อนุมัติแล้ว (${counts.approved})` },
              { id: 'rejected', label: `ขอแก้ไข (${counts.rejected})` },
              { id: 'all', label: `ทั้งหมด (${counts.total})` },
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

      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] divide-y divide-gray-200 text-left text-sm">
          <thead className="bg-gray-50 text-xs font-semibold text-gray-600">
            <tr>
              <th className="px-5 py-3">ผู้สมัคร / พื้นที่</th>
              <th className="px-4 py-3">ประเภท</th>
              <th className="px-4 py-3">สายงานหลัก (โควตา)</th>
              <th className="px-4 py-3">หลักฐาน</th>
              <th className="px-4 py-3">สถานะ</th>
              <th className="px-5 py-3 text-right">การตรวจสอบ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-sm text-gray-500">
                  {filter === 'pending'
                    ? 'ไม่มีคำขอยืนยันตัวตนที่รอตรวจสอบในขณะนี้'
                    : 'ยังไม่มีรายการยืนยันตัวตนในสถานะนี้'}
                </td>
              </tr>
            ) : (
              filtered.map((sub) => {
                const statusMeta = KYC_STATUS_META[sub.status];
                return (
                  <tr key={sub.id} className="hover:bg-gray-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{sub.techName}</p>
                      <p className="mt-0.5 text-xs text-gray-500">
                        {sub.phone} · {sub.serviceArea} · ส่งเมื่อ {formatThaiDate(sub.submittedAt)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs font-semibold">
                      {sub.entityType === 'company' ? (
                        <span className="inline-flex items-center gap-1 text-indigo-800">
                          <Building2 className="h-3.5 w-3.5" />
                          นิติบุคคล
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-sky-800">
                          <UserCheck className="h-3.5 w-3.5" />
                          บุคคลธรรมดา
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs text-gray-800 font-medium">
                      {CATEGORY_MAP[sub.primaryCategory]?.label || sub.primaryCategory}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs text-gray-600 tabular-nums">
                      เครื่องมือ {sub.toolPhotos.length} · ผลงาน {sub.portfolioPhotos.length} · ใบอบรม{' '}
                      {sub.certificateFiles.length}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
                      >
                        {sub.status === 'approved' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : sub.status === 'rejected' ? (
                          <XCircle className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {statusMeta.shortLabel}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenReview(sub)}
                        className="rounded-lg bg-blue-900 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
                      >
                        เปิดตรวจเอกสาร
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Single-Page Admin Review Modal */}
      {reviewing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReviewing(null);
          }}
        >
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-gray-200 bg-[#1E3A8A] px-5 py-4 text-white sm:px-6">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-sky-200">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>ตรวจเอกสารยืนยันตัวตนช่าง (Admin KYC Review)</span>
                  <span className="rounded bg-white/15 px-2 py-0.5 text-[11px] text-white">
                    {KYC_ENTITY_LABELS[reviewing.entityType]}
                  </span>
                </div>
                <h3 className="mt-1 truncate text-lg font-bold">{reviewing.techName}</h3>
                <p className="mt-0.5 text-xs text-blue-100">
                  สายงานหลัก (นับโควตา 1 สายงาน): {CATEGORY_MAP[reviewing.primaryCategory]?.label} ·
                  พื้นที่: {reviewing.serviceArea}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewing(null)}
                aria-label="ปิดหน้าต่าง"
                className="shrink-0 rounded-lg p-1.5 text-blue-100 hover:bg-white/15 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 pb-24 sm:px-6 sm:pb-6">
              {/* Contact & Technical Info */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-gray-500">เบอร์โทร / LINE</p>
                  <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                    {reviewing.phone}
                  </p>
                  {reviewing.lineId && (
                    <p className="text-gray-600">LINE: {reviewing.lineId}</p>
                  )}
                </div>
                <div>
                  <p className="text-gray-500">ประสบการณ์</p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {getKycExperienceLabel(reviewing.experienceRange)}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">ขนาดทีมงาน</p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {getKycTeamSizeLabel(reviewing.teamSizeOption)}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">รับประกันงานติดตั้ง</p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {getKycWarrantyLabel(reviewing.warrantyOption)}
                  </p>
                </div>
                {reviewing.pageUrl && isSafeHttpUrl(reviewing.pageUrl) && (
                  <div className="sm:col-span-2 lg:col-span-4">
                    <p className="text-gray-500">เพจร้าน / เว็บไซต์</p>
                    <a
                      href={reviewing.pageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline"
                    >
                      {reviewing.pageUrl}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
                {reviewing.preferredBrands && reviewing.preferredBrands.length > 0 && (
                  <div className="sm:col-span-2 lg:col-span-4">
                    <p className="text-gray-500">ยี่ห้ออุปกรณ์ที่ถนัด</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {reviewing.preferredBrands.map((b) => (
                        <span
                          key={b}
                          className="rounded-md border border-blue-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-blue-900"
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Identity Documents */}
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  1. เอกสารยืนยันตัวตน (เฉพาะเจ้าของ & แอดมินเท่านั้น)
                </h4>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                  {reviewing.entityType === 'individual' ? (
                    <>
                      <AdminDocCard
                        label="รูปบัตรประชาชน"
                        file={reviewing.idCardFile}
                        onZoom={setLightboxUrl}
                      />
                      <AdminDocCard
                        label="เซลฟี่คู่กับบัตรประชาชน"
                        file={reviewing.selfieWithIdFile}
                        onZoom={setLightboxUrl}
                      />
                    </>
                  ) : (
                    <>
                      <AdminDocCard
                        label="หนังสือรับรองบริษัท"
                        file={reviewing.companyCertFile}
                        onZoom={setLightboxUrl}
                      />
                      <AdminDocCard
                        label="ภ.พ.20"
                        file={reviewing.vatCertFile}
                        onZoom={setLightboxUrl}
                      />
                      <AdminDocCard
                        label="บัตรประชาชนกรรมการ"
                        file={reviewing.directorIdFile}
                        onZoom={setLightboxUrl}
                      />
                    </>
                  )}
                </div>
              </div>

              {/* Tool Photos */}
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  2. รูปถ่ายเครื่องมือ / อุปกรณ์ประจำตัว ({reviewing.toolPhotos.length} รูป)
                </h4>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {reviewing.toolPhotos.map((file, idx) => (
                    <AdminDocCard
                      key={`${file.path}-${idx}`}
                      label={`เครื่องมือ #${idx + 1}`}
                      file={file}
                      onZoom={setLightboxUrl}
                    />
                  ))}
                </div>
              </div>

              {/* Portfolio Photos */}
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  3. รูปถ่ายผลงานจริง ({reviewing.portfolioPhotos.length} รูป)
                </h4>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {reviewing.portfolioPhotos.map((file, idx) => (
                    <AdminDocCard
                      key={`${file.path}-${idx}`}
                      label={`ผลงาน #${idx + 1}`}
                      file={file}
                      onZoom={setLightboxUrl}
                    />
                  ))}
                </div>
              </div>

              {/* Certificates */}
              {reviewing.certificateFiles.length > 0 && (
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    4. เอกสารรับรองวิชาชีพ / ใบอบรม ({reviewing.certificateFiles.length} ไฟล์)
                  </h4>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {reviewing.certificateFiles.map((file, idx) => (
                      <AdminDocCard
                        key={`${file.path}-${idx}`}
                        label={`ใบรับรอง #${idx + 1}`}
                        file={file}
                        onZoom={setLightboxUrl}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Reject reason form */}
              {rejectOpen && (
                <div className="space-y-2.5 rounded-xl border border-red-200 bg-red-50/70 p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-red-900">
                    <AlertTriangle className="h-4 w-4 text-red-600" />
                    <span>ระบุเหตุผลที่ไม่ผ่าน / ขอแก้ไขเพิ่มเติม</span>
                  </div>
                  <textarea
                    rows={3}
                    maxLength={400}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="เช่น รูปบัตรประชาชนไม่ชัด กรุณาถ่ายใหม่ให้เห็นชื่อ-นามสกุลชัดเจน หรือเพิ่มรูปผลงานหลังติดตั้งเสร็จอีก 1 รูป"
                    className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
                  />
                  {rejectError && (
                    <p className="text-xs font-medium text-red-700">{rejectError}</p>
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setRejectOpen(false)}
                      className="rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRejectConfirm}
                      className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                    >
                      {busy ? 'กำลังบันทึก...' : 'ยืนยันส่งกลับแก้ไข'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 bg-gray-50 px-5 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={() => setReviewing(null)}
                className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100"
              >
                ปิดหน้าต่าง
              </button>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setRejectOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                >
                  <XCircle className="h-4 w-4" />
                  ไม่ผ่าน / ขอแก้ไข (Reject)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleApproveClick}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  <BadgeCheck className="h-4 w-4" />
                  {busy
                    ? 'กำลังอนุมัติ...'
                    : reviewing.entityType === 'company'
                    ? 'อนุมัติ (Verified Company)'
                    : 'อนุมัติ (Verified)'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      {lightboxUrl && isSafeKycAssetUrl(lightboxUrl) && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="ปิดภาพขยาย"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={lightboxUrl}
            alt="เอกสารขยายใหญ่"
            className="max-h-[90vh] max-w-[94vw] rounded-lg object-contain"
          />
        </div>
      )}
    </section>
  );
}

function AdminDocCard({
  label,
  file,
  onZoom,
}: {
  label: string;
  file?: KycFileRef;
  onZoom: (url: string) => void;
}) {
  if (!file || !isSafeKycAssetUrl(file.url)) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 bg-gray-50 p-4 text-center text-[11px] text-gray-400">
        <p className="font-semibold text-gray-500">{label}</p>
        <p className="mt-1">ไม่ได้แนบไฟล์</p>
      </div>
    );
  }

  const isPdf = file.contentType === 'application/pdf';
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
      {isPdf ? (
        <a
          href={file.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex aspect-[4/3] flex-col items-center justify-center gap-1.5 bg-gray-50 p-3 text-center hover:bg-sky-50"
        >
          <FileText className="h-8 w-8 text-blue-900" />
          <span className="line-clamp-2 text-[11px] font-semibold text-sky-800 underline">
            เปิดดูไฟล์ PDF
          </span>
        </a>
      ) : (
        <button
          type="button"
          onClick={() => onZoom(file.url)}
          className="group relative block aspect-[4/3] w-full overflow-hidden bg-gray-100"
        >
          <img
            src={file.url}
            alt={label}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
          />
          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-slate-900/75 px-2 py-0.5 text-[10px] font-medium text-white">
            <ZoomIn className="h-3 w-3" />
            ขยาย
          </span>
        </button>
      )}
      <p className="truncate border-t border-gray-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700">
        {label}
      </p>
    </div>
  );
}
