import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../firebase';
import {
  MembershipBillingCycle,
  MembershipOrderStatus,
  MilestoneFileRef,
  TechnicianLevel,
} from '../types';

export interface MembershipPlan {
  level: TechnicianLevel;
  title: string;
  subtitle: string;
  monthlyPrice: number;
  yearlyPrice: number;
  extraTradesLabel: string;
  quotaNote: string;
  highlights: string[];
  minAvgRating?: number;
  includesFeatured?: boolean;
  recommendedFor?: string;
}

export const MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    level: 1,
    title: 'Level 1 · Starter',
    subtitle: 'เริ่มต้นรับงานบนแพลตฟอร์ม',
    monthlyPrice: 0,
    yearlyPrice: 0,
    extraTradesLabel: '1 สายงานหลัก',
    quotaNote: 'กินโควตาหลัก 1 ที่นั่ง',
    highlights: [
      'แสดงโปรไฟล์ในหน้าค้นหาลูกค้า',
      '1 สายงานหลัก (กินโควตาหลัก 1 ที่นั่ง)',
      'ยื่นยืนยันตัวตน (KYC) และสมัครรับงานได้',
    ],
  },
  {
    level: 2,
    title: 'Level 2 · Pro',
    subtitle: 'ขยายสายงานเสริมได้เพิ่ม',
    monthlyPrice: 149,
    yearlyPrice: 1490,
    extraTradesLabel: '+1 สายงานเสริม',
    quotaNote: 'ยังกินโควตาหลักเพียง 1 ที่นั่ง',
    highlights: [
      '1 สายงานหลัก + 1 สายงานเสริม (รวม 2 สายงาน)',
      'สายงานเสริมไม่เบียดโควตาหลักของสายอื่น',
      'แสดงระดับ Pro บนการ์ดช่าง',
    ],
  },
  {
    level: 3,
    title: 'Level 3 · Expert',
    subtitle: 'ช่างมืออาชีพที่ลูกค้าไว้วางใจ',
    monthlyPrice: 349,
    yearlyPrice: 3490,
    extraTradesLabel: '+2 สายงานเสริม',
    quotaNote: 'ยังกินโควตาหลักเพียง 1 ที่นั่ง',
    minAvgRating: 4.0,
    highlights: [
      '1 สายงานหลัก + 2 สายงานเสริม (รวม 3 สายงาน)',
      'เงื่อนไข: คะแนนรีวิวเฉลี่ย >= 4.0 ดาว',
      'แสดงระดับ Expert เพื่อเพิ่มโอกาสปิดงาน',
    ],
  },
  {
    level: 4,
    title: 'Level 4 · Featured',
    subtitle: 'โดดเด่นด้วยป้ายแนะนำหน้าแรก',
    monthlyPrice: 649,
    yearlyPrice: 6490,
    extraTradesLabel: '+3 สายงานเสริม',
    quotaNote: 'ยังกินโควตาหลักเพียง 1 ที่นั่ง',
    includesFeatured: true,
    highlights: [
      '1 สายงานหลัก + 3 สายงานเสริม (รวม 4 สายงาน)',
      'ได้รับป้าย "แนะนำ (Featured)" ในหน้าค้นหา',
      'ถูกจัดอันดับมองเห็นก่อนช่างทั่วไป',
    ],
  },
  {
    level: 5,
    title: 'Level 5 · Enterprise',
    subtitle: 'ครบวงจรสำหรับทีมใหญ่และบริษัท',
    monthlyPrice: 1190,
    yearlyPrice: 11900,
    extraTradesLabel: 'ไม่จำกัดสายงานเสริม',
    quotaNote: 'ยังกินโควตาหลักเพียง 1 ที่นั่ง',
    includesFeatured: true,
    recommendedFor: 'แนะนำสำหรับนิติบุคคล',
    highlights: [
      '1 สายงานหลัก + ไม่จำกัดสายงานเสริม',
      'ได้รับป้าย "แนะนำ (Featured)" อัตโนมัติ',
      'เหมาะสำหรับ หจก. / บริษัท และทีมงานขนาดใหญ่',
    ],
  },
];

export const MEMBERSHIP_ORDER_STATUS_META: Record<
  MembershipOrderStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'รอแอดมินตรวจสอบสลิป',
    badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
  },
  approved: {
    label: 'อนุมัติแล้ว · อัปเกรดสำเร็จ',
    badgeClass: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  },
  rejected: {
    label: 'ไม่อนุมัติ · กรุณาส่งใหม่',
    badgeClass: 'border-red-300 bg-red-50 text-red-800',
  },
};

export function getPlanByLevel(level: TechnicianLevel): MembershipPlan {
  return MEMBERSHIP_PLANS.find((p) => p.level === level) || MEMBERSHIP_PLANS[0];
}

export function getPlanPrice(plan: MembershipPlan, cycle: MembershipBillingCycle): number {
  return cycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
}

/**
 * Generates an EMVCo Thai PromptPay QR payload (CRC16-CCITT) for mobile phone (10 digits)
 * or Tax/National ID (13 digits), with optional exact THB amount.
 */
function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function tlv(id: string, value: string): string {
  return `${id}${value.length.toString().padStart(2, '0')}${value}`;
}

export function buildPromptPayPayload(promptPayId: string, amount?: number): string | null {
  const digits = promptPayId.replace(/\D/g, '');
  let targetTag = '';
  if (digits.length === 10 && digits.startsWith('0')) {
    targetTag = tlv('01', `0066${digits.slice(1)}`);
  } else if (digits.length === 13) {
    targetTag = tlv('02', digits);
  } else if (digits.length === 15) {
    targetTag = tlv('03', digits);
  } else {
    return null;
  }

  const merchantAccount = tlv('29', tlv('00', 'A000000677010111') + targetTag);
  const amountTag =
    typeof amount === 'number' && amount > 0 ? tlv('54', amount.toFixed(2)) : '';

  const base =
    tlv('00', '01') +
    tlv('01', amountTag ? '12' : '11') +
    merchantAccount +
    tlv('58', 'TH') +
    tlv('53', '764') +
    amountTag +
    '6304';

  return base + crc16Ccitt(base);
}

function sanitizeSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'item';
}

async function compressSlipImage(file: File, maxWidth = 1200, quality = 0.8): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์สลิปได้'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์รูปภาพสลิปไม่ถูกต้อง'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('ไม่สามารถประมวลผลรูปภาพได้'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error('ไม่สามารถบีบอัดรูปภาพได้'))),
          'image/jpeg',
          quality
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadMembershipSlip(
  file: File,
  ownerUid: string,
  techId: string
): Promise<MilestoneFileRef> {
  const isImage = file.type.startsWith('image/');
  const isPdf = file.type === 'application/pdf';
  if (!isImage && !isPdf) {
    throw new Error('รองรับเฉพาะไฟล์รูปภาพสลิป (JPG/PNG/WEBP) หรือ PDF เท่านั้น');
  }
  const maxBytes = isPdf ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(isPdf ? 'ไฟล์ PDF ต้องมีขนาดไม่เกิน 5 MB' : 'ไฟล์รูปภาพต้องมีขนาดไม่เกิน 10 MB');
  }

  let uploadBlob: Blob = file;
  let contentType = file.type;
  let ext = isPdf ? 'pdf' : 'jpg';
  if (isImage) {
    uploadBlob = await compressSlipImage(file);
    contentType = 'image/jpeg';
    ext = 'jpg';
  }

  const safeUid = sanitizeSegment(ownerUid);
  const safeTech = sanitizeSegment(techId);
  const uniqueName = `slip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const path = `memberships/${safeUid}/${safeTech}/${uniqueName}`;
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
