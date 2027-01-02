import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../firebase';
import { ChatRoom, ChatRoomType, MilestoneFileRef } from '../types';

export const CHAT_ROOM_TYPE_META: Record<
  ChatRoomType,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  job_pair: {
    label: 'ลูกค้า ↔ ช่าง',
    shortLabel: 'งานประจำคู่',
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-900',
  },
  support_customer: {
    label: 'ลูกค้า ↔ แอดมิน',
    shortLabel: 'ลูกค้า',
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-900',
  },
  support_tech: {
    label: 'แอดมิน ↔ ช่าง',
    shortLabel: 'ช่าง',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-900',
  },
};

export interface QuickReplyPreset {
  id: string;
  label: string;
  text: string;
}

export const ADMIN_QUICK_REPLIES: Record<'all' | ChatRoomType, QuickReplyPreset[]> = {
  all: [
    {
      id: 'greet',
      label: 'รับเรื่องแล้ว',
      text: 'สวัสดีครับ ทีมงาน ProLink-Tech ได้รับข้อความของคุณแล้ว กำลังตรวจสอบข้อมูลให้ครับ',
    },
    {
      id: 'thanks',
      label: 'ขอบคุณ/ปิดเคส',
      text: 'ดำเนินการเรียบร้อยแล้วครับ หากมีข้อสงสัยหรือต้องการความช่วยเหลือเพิ่มเติมสามารถทักมาได้ตลอดครับ',
    },
  ],
  job_pair: [
    {
      id: 'dispute_join',
      label: 'แอดมินเข้าตรวจ',
      text: 'แอดมินเข้ามาตรวจสอบห้องสนทนานี้ตามคำร้องแจ้งปัญหาแล้วครับ กรุณาแจ้งรายละเอียดเพิ่มเติมและแนบหลักฐานที่เกี่ยวข้องไว้ในแชตนี้ได้เลยครับ',
    },
    {
      id: 'milestone_remind',
      label: 'ย้ำแนบสลิป 30/40/30',
      text: 'เพื่อความปลอดภัยของทั้งสองฝ่าย กรุณาแนบสลิปและรูปความคืบหน้าไว้ในระบบติดตามงาน 30/40/30 ทุกงวดนะครับ',
    },
  ],
  support_customer: [
    {
      id: 'cust_slip',
      label: 'ขอสลิปเพิ่ม',
      text: 'รบกวนส่งรูปสลิปการโอนที่เห็นยอดเงิน วัน-เวลา และเลขบัญชีปลายทางชัดเจนอีกครั้งเพื่อให้แอดมินตรวจสอบครับ',
    },
    {
      id: 'cust_review',
      label: 'วิธีรีวิวช่าง',
      text: 'เมื่อจบงวดที่ 3 และแอดมินกดปิดงานเรียบร้อยแล้ว ปุ่มให้คะแนนรีวิวช่างจะเปิดให้ใช้งานอัตโนมัติในหน้าประกาศงานของคุณครับ',
    },
  ],
  support_tech: [
    {
      id: 'tech_kyc',
      label: 'ขอเอกสาร KYC',
      text: 'รบกวนอัปโหลดรูปเอกสาร KYC ให้คมชัดอีกครั้ง โดยสามารถขีดคร่อมข้อความ "ใช้สำหรับยืนยันตัวตนกับ ProLink-Tech เท่านั้น" และปิดบังศาสนา/หมู่เลือดได้ครับ',
    },
    {
      id: 'tech_upgrade',
      label: 'อนุมัติอัปเกรด',
      text: 'แอดมินตรวจสอบสลิปค่าอัปเกรดเรียบร้อยและอนุมัติปรับ Level ให้โปรไฟล์ของคุณแล้วครับ ขอบคุณที่ใช้บริการ ProLink-Tech ครับ',
    },
    {
      id: 'tech_fee',
      label: 'ยืนยันค่าธรรมเนียม',
      text: 'แอดมินได้รับสลิปค่าธรรมเนียมเปิดงานเรียบร้อยแล้วครับ ระบบบันทึกหลักฐาน 30/40/30 และจะนับประวัติงานเพื่อไต่ระดับ Level ให้ครับ',
    },
  ],
};

export function getJobChatRoomId(jobId: string): string {
  return `job_${jobId}`;
}

export function getCustomerSupportRoomId(uid: string): string {
  return `support_c_${uid}`;
}

export function getTechSupportRoomId(uid: string): string {
  return `support_t_${uid}`;
}

export function getRoomUnreadCount(
  room: ChatRoom,
  viewerRole: 'customer' | 'technician' | 'admin'
): number {
  if (viewerRole === 'admin') return room.unreadByAdmin || 0;
  if (viewerRole === 'customer') return room.unreadByCustomer || 0;
  return room.unreadByTechnician || 0;
}

export function formatChatTime(iso: string | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function sanitizeSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'item';
}

async function compressChatImage(file: File, maxWidth = 1280, quality = 0.78): Promise<Blob> {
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

export async function uploadChatAttachment(
  file: File,
  roomId: string,
  senderUid: string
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
    uploadBlob = await compressChatImage(file);
    contentType = 'image/jpeg';
    ext = 'jpg';
  }

  const safeRoom = sanitizeSegment(roomId);
  const safeUid = sanitizeSegment(senderUid);
  const uniqueName = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const path = `chats/${safeRoom}/${safeUid}/${uniqueName}`;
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

export function canUseBrowserNotifications(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function notifyNewChatMessage(title: string, body: string): void {
  if (!canUseBrowserNotifications()) return;
  if (Notification.permission !== 'granted') return;
  if (document.visibilityState === 'visible') return;
  try {
    new Notification(title, {
      body: body.slice(0, 120),
      tag: 'prolink-chat-alert',
    });
  } catch {
    // Ignore restricted notification contexts (e.g. iframes)
  }
}
