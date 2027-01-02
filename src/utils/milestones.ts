import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../firebase';
import { MilestoneFileRef, MilestoneRecord } from '../types';

export const MILESTONE_STAGE1_PERCENT = 30;
export const MILESTONE_STAGE2_PERCENT = 40;
export const MILESTONE_STAGE3_PERCENT = 30;

export const MILESTONE_SAFETY_NOTICE =
  'เพื่อความปลอดภัย กรุณาโอนเงินตรงเข้าบัญชีช่างตามงวดงาน 30/40/30 และอัปโหลดสลิปเข้าระบบทุกครั้งเพื่อให้แอดมินบันทึกเป็นหลักฐาน';

export function calculateMilestoneSplit(totalAmount: number): {
  totalAmount: number;
  stage1Amount: number;
  stage2Amount: number;
  stage3Amount: number;
} {
  const safeTotal = Math.max(0, Math.round(Number(totalAmount) || 0));
  const stage1Amount = Math.round(safeTotal * (MILESTONE_STAGE1_PERCENT / 100));
  const stage2Amount = Math.round(safeTotal * (MILESTONE_STAGE2_PERCENT / 100));
  const stage3Amount = Math.max(0, safeTotal - stage1Amount - stage2Amount);
  return { totalAmount: safeTotal, stage1Amount, stage2Amount, stage3Amount };
}

export function getMilestoneSummaryLabel(record: MilestoneRecord): {
  shortLabel: string;
  badgeClass: string;
  needsAdmin: boolean;
} {
  if (record.overallStatus === 'disputed') {
    return {
      shortLabel: 'มีข้อพิพาท · รอแอดมิน',
      badgeClass: 'border-red-300 bg-red-50 text-red-800',
      needsAdmin: true,
    };
  }
  if (record.overallStatus === 'completed' || record.stage3.status === 'closed') {
    return {
      shortLabel: 'ปิดงานครบ 3 งวด',
      badgeClass: 'border-emerald-300 bg-emerald-50 text-emerald-800',
      needsAdmin: false,
    };
  }
  if (record.stage3.status === 'pending_admin') {
    return {
      shortLabel: 'งวด 3 · รอแอดมินปิดงาน',
      badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
      needsAdmin: true,
    };
  }
  if (record.stage3.status === 'pending_slip') {
    return {
      shortLabel: 'งวด 3 · รอลูกค้าแนบสลิป',
      badgeClass: 'border-sky-300 bg-sky-50 text-sky-900',
      needsAdmin: false,
    };
  }
  if (record.stage3.status === 'pending_completion_photo') {
    return {
      shortLabel: 'งวด 3 · รอช่างส่งงาน/ประกัน',
      badgeClass: 'border-blue-300 bg-blue-50 text-blue-900',
      needsAdmin: false,
    };
  }
  if (record.stage2.status === 'pending_admin') {
    return {
      shortLabel: 'งวด 2 · รอแอดมินรับทราบ',
      badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
      needsAdmin: true,
    };
  }
  if (record.stage2.status === 'pending_slip') {
    return {
      shortLabel: 'งวด 2 · รอลูกค้าแนบสลิป',
      badgeClass: 'border-sky-300 bg-sky-50 text-sky-900',
      needsAdmin: false,
    };
  }
  if (record.stage2.status === 'pending_site_photo') {
    return {
      shortLabel: 'งวด 2 · รอช่างแนบรูปหน้างาน',
      badgeClass: 'border-blue-300 bg-blue-50 text-blue-900',
      needsAdmin: false,
    };
  }
  if (record.stage1.status === 'pending_admin') {
    return {
      shortLabel: 'งวด 1 · รอแอดมินรับทราบ',
      badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
      needsAdmin: true,
    };
  }
  if (record.stage1.status === 'pending_tech_confirm') {
    return {
      shortLabel: 'งวด 1 · รอช่างยืนยันรับเงิน',
      badgeClass: 'border-indigo-300 bg-indigo-50 text-indigo-900',
      needsAdmin: false,
    };
  }
  return {
    shortLabel: 'งวด 1 · รอลูกค้าโอนมัดจำ 30%',
    badgeClass: 'border-gray-300 bg-gray-100 text-gray-800',
    needsAdmin: false,
  };
}

export function isMilestoneAwaitingAdmin(record: MilestoneRecord): boolean {
  return getMilestoneSummaryLabel(record).needsAdmin;
}

export function isSafeStorageUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function compressImageFile(file: File, maxWidth = 1280, quality = 0.78): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์รูปภาพไม่ถูกต้อง'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('เบราว์เซอร์ไม่รองรับการประมวลผลรูปภาพ'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('ไม่สามารถบีบอัดรูปภาพได้'));
              return;
            }
            resolve(blob);
          },
          'image/jpeg',
          quality
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function sanitizeSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'item';
}

export async function uploadMilestoneFile(
  file: File,
  jobId: string,
  uploaderUid: string,
  prefix: string
): Promise<MilestoneFileRef> {
  const isImage = file.type.startsWith('image/');
  const isPdf = file.type === 'application/pdf';
  if (!isImage && !isPdf) {
    throw new Error('รองรับเฉพาะไฟล์รูปภาพ (JPG/PNG/WEBP) หรือ PDF เท่านั้น');
  }
  const maxBytes = isPdf ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(isPdf ? 'ไฟล์ PDF ต้องมีขนาดไม่เกิน 5 MB' : 'ไฟล์รูปภาพต้องมีขนาดไม่เกิน 10 MB');
  }

  let uploadBlob: Blob = file;
  let contentType = file.type;
  let ext = isPdf ? 'pdf' : 'jpg';

  if (isImage) {
    uploadBlob = await compressImageFile(file);
    contentType = 'image/jpeg';
    ext = 'jpg';
  }

  const safeJob = sanitizeSegment(jobId);
  const safeUid = sanitizeSegment(uploaderUid);
  const safePrefix = sanitizeSegment(prefix);
  const uniqueName = `${safePrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const path = `milestones/${safeJob}/${safeUid}/${uniqueName}`;
  const storageRef = ref(storage, path);

  await uploadBytes(storageRef, uploadBlob, { contentType });
  const url = await getDownloadURL(storageRef);

  return {
    url,
    path,
    name: file.name.slice(0, 120),
    contentType,
  };
}
