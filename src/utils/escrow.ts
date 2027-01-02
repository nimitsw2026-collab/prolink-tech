import { EscrowPayment, EscrowStatus } from '../types';

export const ESCROW_FIRST_PERCENT = 70;
export const ESCROW_SECOND_PERCENT = 30;

export interface EscrowSplit {
  totalAmount: number;
  firstAmount: number;
  secondAmount: number;
}

/**
 * Calculates deterministic integer THB split for 70% (job approval) and 30% (completed delivery).
 * Guarantees firstAmount + secondAmount === totalAmount.
 */
export function calculateEscrowSplit(rawAmount: number): EscrowSplit {
  const safeTotal = Math.max(0, Math.round(Number.isFinite(rawAmount) ? rawAmount : 0));
  const firstAmount = Math.round(safeTotal * (ESCROW_FIRST_PERCENT / 100));
  const secondAmount = safeTotal - firstAmount;
  return {
    totalAmount: safeTotal,
    firstAmount,
    secondAmount,
  };
}

export interface EscrowStatusMeta {
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  step: 0 | 1 | 2 | 3 | 4;
}

export const ESCROW_STATUS_META: Record<EscrowStatus, EscrowStatusMeta> = {
  awaiting_deposit: {
    label: 'รอโอนเงินพักไว้ที่บัญชีกลาง',
    shortLabel: 'รอชำระพักเงิน',
    description: 'กรุณาโอนยอดเต็มเข้าบัญชีกลางและแนบหลักฐานการโอนเพื่อเปิดงานอย่างปลอดภัย',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    step: 1,
  },
  awaiting_verification: {
    label: 'แนบสลิปแล้ว · รอตรวจสอบยอด',
    shortLabel: 'รอตรวจสลิป',
    description: 'แอดมินกำลังตรวจสอบยอดเงินเข้าบัญชีกลาง ก่อนอนุมัติเริ่มงานและจ่ายงวดที่ 1 (70%)',
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-800',
    step: 1,
  },
  funded: {
    label: 'พักเงินครบ 100% · รออนุมัติจ่าย 70%',
    shortLabel: 'พักเงินครบแล้ว',
    description: 'เงินอยู่ในระบบพักเงินเรียบร้อย รอแอดมินอนุมัติงานและโอนงวดที่ 1 (70%) ให้ช่าง',
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-900',
    step: 2,
  },
  first_released: {
    label: 'โอนงวดที่ 1 (70%) แล้ว · กำลังดำเนินงาน',
    shortLabel: 'จ่ายแล้ว 70%',
    description: 'โอนงวดแรก 70% ให้ช่างแล้ว และยังคงพักเงินอีก 30% ไว้จนกว่างานจะส่งมอบเสร็จเรียบร้อย',
    badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-800',
    step: 2,
  },
  delivery_submitted: {
    label: 'ช่างส่งมอบงานแล้ว · รอลูกค้าตรวจรับ',
    shortLabel: 'รอตรวจรับงาน',
    description: 'ช่างแจ้งส่งมอบงานเรียบร้อยแล้ว กรุณาลูกค้าตรวจสอบผลงานและกดยืนยันเพื่อปล่อยงวด 30%',
    badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
    step: 3,
  },
  customer_approved: {
    label: 'ตรวจรับเรียบร้อย · รอโอนงวดที่ 2 (30%)',
    shortLabel: 'รอโอนงวด 30%',
    description: 'ลูกค้ายืนยันรับมอบงานเสร็จสมบูรณ์แล้ว รอแอดมินโอนเงินพัก 30% สุดท้ายให้ช่าง',
    badgeClass: 'border-teal-200 bg-teal-50 text-teal-800',
    step: 3,
  },
  completed: {
    label: 'ชำระครบ 100% (70% + 30%) · ปิดงานสมบูรณ์',
    shortLabel: 'ปิดยอด 100%',
    description: 'โอนเงินงวดที่ 1 (70%) และงวดที่ 2 (30%) ให้ช่างครบเรียบร้อยแล้ว',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    step: 4,
  },
  disputed: {
    label: 'ระงับชั่วคราว · มีการแจ้งข้อพิพาท',
    shortLabel: 'มีข้อพิพาท',
    description: 'ระบบพักเงินที่เหลือไว้ชั่วคราว เพื่อให้แอดมินประสานงานและตัดสินอย่างเป็นธรรม',
    badgeClass: 'border-red-200 bg-red-50 text-red-800',
    step: 0,
  },
  refunded: {
    label: 'คืนเงินให้ลูกค้าเรียบร้อยแล้ว',
    shortLabel: 'คืนเงินแล้ว',
    description: 'รายการพักเงินนี้ได้รับการยกเลิกและคืนเงินให้ลูกค้าแล้ว',
    badgeClass: 'border-gray-300 bg-gray-100 text-gray-700',
    step: 0,
  },
};

export function getEscrowHeldAmount(escrow: EscrowPayment): number {
  switch (escrow.status) {
    case 'funded':
      return escrow.totalAmount;
    case 'first_released':
    case 'delivery_submitted':
    case 'customer_approved':
    case 'disputed':
      return escrow.secondTrancheAmount;
    default:
      return 0;
  }
}

export function getEscrowReleasedAmount(escrow: EscrowPayment): number {
  switch (escrow.status) {
    case 'first_released':
    case 'delivery_submitted':
    case 'customer_approved':
      return escrow.firstTrancheAmount;
    case 'completed':
      return escrow.totalAmount;
    default:
      return 0;
  }
}

export function isSafeImageUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/webp;base64,') ||
    trimmed.startsWith('https://')
  );
}

/**
 * Compresses an uploaded image file (slip or delivery proof) into a compact JPEG data URL
 * so it stays safely under Firestore document size limits.
 */
export async function compressEscrowImage(
  file: File,
  maxWidth = 900,
  quality = 0.65
): Promise<string> {
  if (!file.type || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP เท่านั้น');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('ขนาดไฟล์รูปภาพต้องไม่เกิน 10 MB');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('ไม่สามารถโหลดไฟล์รูปภาพได้'));
    image.src = dataUrl;
  });

  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const targetWidth = Math.max(1, Math.round(img.width * scale));
  const targetHeight = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('เบราว์เซอร์ไม่รองรับการบีบอัดรูปภาพ');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const compressed = canvas.toDataURL('image/jpeg', quality);
  if (compressed.length > 260 * 1024) {
    return canvas.toDataURL('image/jpeg', 0.45);
  }
  return compressed;
}
