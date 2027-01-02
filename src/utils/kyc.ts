import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { storage } from '../firebase';
import {
  KycEntityType,
  KycExperienceRange,
  KycFileRef,
  KycStatus,
  KycTeamSizeOption,
  KycWarrantyOption,
  TechnicianProfile,
  TradeCategory,
} from '../types';

export const KYC_ENTITY_LABELS: Record<KycEntityType, string> = {
  individual: 'บุคคลธรรมดา / ทีมช่างอิสระ',
  company: 'นิติบุคคล (หจก./บริษัท)',
};

export const KYC_STATUS_META: Record<
  'none' | KycStatus,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  none: {
    label: 'ยังไม่ได้ส่งเอกสารยืนยันตัวตน',
    shortLabel: 'ยังไม่ยืนยันตัวตน',
    badgeClass: 'border-gray-200 bg-gray-100 text-gray-700',
  },
  pending: {
    label: 'อยู่ระหว่างการตรวจสอบโดยทีมงาน',
    shortLabel: 'รอตรวจสอบ KYC',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  approved: {
    label: 'ยืนยันตัวตนแล้ว (Verified)',
    shortLabel: 'Verified',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  rejected: {
    label: 'ไม่ผ่าน / ขอข้อมูลเพิ่มเติม',
    shortLabel: 'ขอแก้ไข KYC',
    badgeClass: 'border-red-200 bg-red-50 text-red-800',
  },
};

export const KYC_EXPERIENCE_OPTIONS: Array<{ value: KycExperienceRange; label: string }> = [
  { value: '1_3', label: '1–3 ปี' },
  { value: '3_5', label: '3–5 ปี' },
  { value: '5_plus', label: '5 ปีขึ้นไป' },
];

export const KYC_TEAM_SIZE_OPTIONS: Array<{ value: KycTeamSizeOption; label: string }> = [
  { value: 'solo', label: 'ทำคนเดียว' },
  { value: 'small_2_3', label: 'ทีม 2–3 คน' },
  { value: 'large_4_plus', label: 'ทีม 4 คนขึ้นไป' },
];

export const KYC_WARRANTY_OPTIONS: Array<{ value: KycWarrantyOption; label: string }> = [
  { value: '3_months', label: '3 เดือน' },
  { value: '6_months', label: '6 เดือน' },
  { value: '1_year', label: '1 ปี' },
  { value: 'none', label: 'ไม่มี' },
];

export const KYC_BRAND_SUGGESTIONS: string[] = [
  'MikroTik',
  'Ubiquiti',
  'Cisco',
  'Hikvision',
  'Dahua',
  'ZKTeco',
  'HIP',
  'Schneider',
  'ABB',
  'Huawei Solar',
  'SMA',
  'Longi',
  'Panasonic',
  'Honeywell',
  'TP-Link Omada',
];

export function getKycExperienceLabel(val?: KycExperienceRange): string {
  return KYC_EXPERIENCE_OPTIONS.find((o) => o.value === val)?.label || '-';
}

export function getKycTeamSizeLabel(val?: KycTeamSizeOption): string {
  return KYC_TEAM_SIZE_OPTIONS.find((o) => o.value === val)?.label || '-';
}

export function getKycWarrantyLabel(val?: KycWarrantyOption): string {
  return KYC_WARRANTY_OPTIONS.find((o) => o.value === val)?.label || '-';
}

export function getPrimaryCategory(tech: Pick<TechnicianProfile, 'primaryCategory' | 'categories'>): TradeCategory {
  return tech.primaryCategory || tech.categories[0] || 'network';
}

export function getSecondaryCategories(
  tech: Pick<TechnicianProfile, 'primaryCategory' | 'categories'>
): TradeCategory[] {
  const primary = getPrimaryCategory(tech);
  return tech.categories.filter((c) => c !== primary);
}

export function isSafeHttpUrl(raw: string | undefined | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeKycAssetUrl(raw: string | undefined | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  return (
    trimmed.startsWith('https://firebasestorage.googleapis.com/') ||
    trimmed.startsWith('https://storage.googleapis.com/') ||
    trimmed.startsWith('https://')
  );
}

const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const DOC_MIME_TYPES = [...IMAGE_MIME_TYPES, 'application/pdf'];

/**
 * Compresses an image file via canvas before uploading to Firebase Storage so mobile uploads stay fast and legible.
 */
async function compressImageToBlob(
  file: File,
  maxWidth = 1400,
  quality = 0.8
): Promise<Blob> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('ไม่สามารถเปิดไฟล์รูปภาพได้'));
    el.src = dataUrl;
  });

  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('เบราว์เซอร์ไม่รองรับการบีบอัดรูปภาพ');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('ไม่สามารถสร้างไฟล์รูปภาพหลังบีบอัดได้'));
        else resolve(blob);
      },
      'image/jpeg',
      quality
    );
  });
}

function sanitizeFileSegment(raw: string): string {
  return raw.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 48) || 'file';
}

export async function uploadKycFile(params: {
  uid: string;
  techId: string;
  folder: string;
  file: File;
  allowPdf?: boolean;
  onProgress?: (pct: number) => void;
}): Promise<KycFileRef> {
  const { uid, techId, folder, file, allowPdf = false, onProgress } = params;
  const allowedTypes = allowPdf ? DOC_MIME_TYPES : IMAGE_MIME_TYPES;

  if (!file.type || !allowedTypes.includes(file.type)) {
    throw new Error(
      allowPdf
        ? 'รองรับเฉพาะไฟล์ JPG, PNG, WebP หรือ PDF เท่านั้น'
        : 'รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP เท่านั้น'
    );
  }
  const maxBytes = file.type === 'application/pdf' ? 5 * 1024 * 1024 : 12 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(
      file.type === 'application/pdf'
        ? 'ขนาดไฟล์ PDF ต้องไม่เกิน 5 MB'
        : 'ขนาดไฟล์รูปภาพต้องไม่เกิน 12 MB'
    );
  }

  let uploadBody: Blob | File = file;
  let contentType = file.type;
  let ext = file.type === 'application/pdf' ? 'pdf' : 'jpg';

  if (file.type !== 'application/pdf') {
    uploadBody = await compressImageToBlob(
      file,
      folder.includes('id') || folder.includes('cert') ? 1400 : 1200,
      0.8
    );
    contentType = 'image/jpeg';
    ext = 'jpg';
  }

  const safeUid = sanitizeFileSegment(uid);
  const safeTechId = sanitizeFileSegment(techId);
  const safeFolder = sanitizeFileSegment(folder);
  const uniqueName = `${safeFolder}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const storagePath = `kyc/${safeUid}/${safeTechId}/${uniqueName}`;
  const storageRef = ref(storage, storagePath);

  const task = uploadBytesResumable(storageRef, uploadBody, {
    contentType,
  });

  await new Promise<void>((resolve, reject) => {
    task.on(
      'state_changed',
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (error) => {
        const code =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code: unknown }).code)
            : '';
        if (code === 'storage/unauthorized') {
          reject(
            new Error(
              'ไม่มีสิทธิ์อัปโหลดไฟล์ (storage/unauthorized) กรุณาตรวจสอบและ Publish Firebase Storage Rules ก่อนลองใหม่'
            )
          );
        } else {
          reject(new Error(error instanceof Error ? error.message : 'อัปโหลดไฟล์ไม่สำเร็จ'));
        }
      },
      () => resolve()
    );
  });

  const url = await getDownloadURL(storageRef);
  return {
    url,
    path: storagePath,
    name: file.name.slice(0, 120),
    contentType,
  };
}
