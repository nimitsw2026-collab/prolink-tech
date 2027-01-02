import { Review, TechnicianLevel } from '../types';

export interface TechnicianLevelMeta {
  level: TechnicianLevel;
  shortLabel: string;
  name: string;
  maxCategories: number; // Infinity for unlimited
  limitLabel: string;
  minReviews: number;
  minRating: number;
  criteriaLabel: string;
  description: string;
  badgeClass: string;
  accentTextClass: string;
  borderClass: string;
  bgClass: string;
}

export interface CustomerLevelMeta {
  level: TechnicianLevel; // Shares 1-5 scale
  shortLabel: string;
  name: string;
  minReviews: number;
  minRating: number;
  criteriaLabel: string;
  description: string;
  badgeClass: string;
  accentTextClass: string;
  borderClass: string;
  bgClass: string;
}

export const TECHNICIAN_LEVELS: TechnicianLevelMeta[] = [
  {
    level: 1,
    shortLabel: 'Lv.1',
    name: 'ช่างเริ่มต้น',
    maxCategories: 1,
    limitLabel: 'รับได้ 1 สายงาน',
    minReviews: 0,
    minRating: 0,
    criteriaLabel: 'สมัครใหม่',
    description: 'เหมาะสำหรับช่างเฉพาะทางที่เริ่มต้นสร้างโปรไฟล์และสะสมรีวิว',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    accentTextClass: 'text-slate-700',
    borderClass: 'border-slate-200',
    bgClass: 'bg-slate-50',
  },
  {
    level: 2,
    shortLabel: 'Lv.2',
    name: 'ช่างมาตรฐาน',
    maxCategories: 2,
    limitLabel: 'รับได้ 2 สายงาน',
    minReviews: 3,
    minRating: 4.0,
    criteriaLabel: '≥ 3 รีวิว · เฉลี่ย ≥ 4.0',
    description: 'รองรับช่างที่ดูแลงานคู่กัน เช่น เน็ตเวิร์ค + กล้องวงจรปิด',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    accentTextClass: 'text-sky-700',
    borderClass: 'border-sky-200',
    bgClass: 'bg-sky-50/60',
  },
  {
    level: 3,
    shortLabel: 'Lv.3',
    name: 'ช่างมืออาชีพ',
    maxCategories: 3,
    limitLabel: 'รับได้ 3 สายงาน',
    minReviews: 8,
    minRating: 4.3,
    criteriaLabel: '≥ 8 รีวิว · เฉลี่ย ≥ 4.3',
    description: 'เหมาะสำหรับทีมช่างหรือช่างมากประสบการณ์ที่รับงานได้หลากหลาย',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    accentTextClass: 'text-indigo-700',
    borderClass: 'border-indigo-200',
    bgClass: 'bg-indigo-50/60',
  },
  {
    level: 4,
    shortLabel: 'Lv.4',
    name: 'ช่างผู้เชี่ยวชาญ',
    maxCategories: 4,
    limitLabel: 'รับได้ 4 สายงาน',
    minReviews: 15,
    minRating: 4.5,
    criteriaLabel: '≥ 15 รีวิว · เฉลี่ย ≥ 4.5',
    description: 'สำหรับทีมงานระบบขนาดกลางถึงใหญ่ที่ให้บริการหลายระบบครบวงจร',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    accentTextClass: 'text-emerald-700',
    borderClass: 'border-emerald-200',
    bgClass: 'bg-emerald-50/60',
  },
  {
    level: 5,
    shortLabel: 'Lv.5',
    name: 'ช่างระดับมาสเตอร์',
    maxCategories: Number.POSITIVE_INFINITY,
    limitLabel: 'รับได้ไม่จำกัด',
    minReviews: 30,
    minRating: 4.7,
    criteriaLabel: '≥ 30 รีวิว · เฉลี่ย ≥ 4.7',
    description: 'ระดับสูงสุด รับงานได้ทุกสายงานในระบบพร้อมความน่าเชื่อถือสูงสุด',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
    accentTextClass: 'text-amber-700',
    borderClass: 'border-amber-300',
    bgClass: 'bg-amber-50/70',
  },
];

export const CUSTOMER_LEVELS: CustomerLevelMeta[] = [
  {
    level: 1,
    shortLabel: 'Lv.1',
    name: 'ผู้ว่าจ้างใหม่',
    minReviews: 0,
    minRating: 0,
    criteriaLabel: 'สมัครใหม่',
    description: 'บัญชีเริ่มต้นสำหรับโพสต์หาช่างและเริ่มสะสมคะแนนความน่าเชื่อถือ',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    accentTextClass: 'text-slate-700',
    borderClass: 'border-slate-200',
    bgClass: 'bg-slate-50',
  },
  {
    level: 2,
    shortLabel: 'Lv.2',
    name: 'ผู้ว่าจ้างทั่วไป',
    minReviews: 2,
    minRating: 4.0,
    criteriaLabel: '≥ 2 รีวิว · เฉลี่ย ≥ 4.0',
    description: 'มีประวัติว่าจ้างและประสานงานชัดเจน ช่างมั่นใจรับงานได้ง่ายขึ้น',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    accentTextClass: 'text-sky-700',
    borderClass: 'border-sky-200',
    bgClass: 'bg-sky-50/60',
  },
  {
    level: 3,
    shortLabel: 'Lv.3',
    name: 'ผู้ว่าจ้างน่าเชื่อถือ',
    minReviews: 5,
    minRating: 4.3,
    criteriaLabel: '≥ 5 รีวิว · เฉลี่ย ≥ 4.3',
    description: 'ได้รับความไว้วางใจจากช่าง ชำระเงินตรงเวลาและให้ข้อมูลครบถ้วน',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    accentTextClass: 'text-indigo-700',
    borderClass: 'border-indigo-200',
    bgClass: 'bg-indigo-50/60',
  },
  {
    level: 4,
    shortLabel: 'Lv.4',
    name: 'ผู้ว่าจ้างมืออาชีพ',
    minReviews: 10,
    minRating: 4.5,
    criteriaLabel: '≥ 10 รีวิว · เฉลี่ย ≥ 4.5',
    description: 'ลูกค้าประจำ/องค์กรคุณภาพสูง ช่างให้ความสำคัญและตอบรับรวดเร็ว',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    accentTextClass: 'text-emerald-700',
    borderClass: 'border-emerald-200',
    bgClass: 'bg-emerald-50/60',
  },
  {
    level: 5,
    shortLabel: 'Lv.5',
    name: 'ผู้ว่าจ้างพรีเมียม',
    minReviews: 20,
    minRating: 4.7,
    criteriaLabel: '≥ 20 รีวิว · เฉลี่ย ≥ 4.7',
    description: 'ผู้ว่าจ้างระดับสูงสุดของระบบ ได้รับความเชื่อมั่นเต็มที่จากช่างทั่วประเทศ',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
    accentTextClass: 'text-amber-700',
    borderClass: 'border-amber-300',
    bgClass: 'bg-amber-50/70',
  },
];

export const TECH_REVIEW_TAGS = [
  'งานเรียบร้อยตรงสเปก',
  'ตรงต่อเวลา',
  'สื่อสารชัดเจน',
  'ราคาเป็นธรรม',
  'เก็บงานสะอาด',
  'ให้คำแนะนำดี',
];

export const CUSTOMER_REVIEW_TAGS = [
  'ข้อมูลหน้างานชัดเจน',
  'ชำระเงินตรงเวลา',
  'ประสานงานง่าย',
  'ให้เกียรติทีมงาน',
  'พร้อมเข้าหน้างาน',
];

export const STAR_RATING_LABELS: Record<number, string> = {
  1: 'ควรปรับปรุง',
  2: 'พอใช้',
  3: 'ปานกลาง',
  4: 'ดีมาก',
  5: 'ยอดเยี่ยม',
};

export interface RatingSummary {
  count: number;
  average: number;
  starCounts: Record<1 | 2 | 3 | 4 | 5, number>;
}

export function computeRatingSummary(reviews: Pick<Review, 'rating'>[]): RatingSummary {
  const starCounts: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  if (reviews.length === 0) {
    return { count: 0, average: 0, starCounts };
  }
  let sum = 0;
  for (const r of reviews) {
    const val = Math.min(5, Math.max(1, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
    starCounts[val] += 1;
    sum += val;
  }
  return {
    count: reviews.length,
    average: Math.round((sum / reviews.length) * 10) / 10,
    starCounts,
  };
}

export function normalizeTechnicianLevel(level?: number): TechnicianLevel {
  if (level === 2 || level === 3 || level === 4 || level === 5) return level;
  return 1;
}

export function getTechnicianLevelMeta(level?: number): TechnicianLevelMeta {
  const normalized = normalizeTechnicianLevel(level);
  return TECHNICIAN_LEVELS.find((item) => item.level === normalized) || TECHNICIAN_LEVELS[0];
}

export function getMaxCategoriesForLevel(level?: number): number {
  return getTechnicianLevelMeta(level).maxCategories;
}

export function getNextLevelMeta(level?: number): TechnicianLevelMeta | null {
  const normalized = normalizeTechnicianLevel(level);
  if (normalized >= 5) return null;
  return TECHNICIAN_LEVELS[normalized]; // index = level (0-based)
}

export function formatCategoryCountLimit(count: number, level?: number): string {
  const meta = getTechnicianLevelMeta(level);
  if (!Number.isFinite(meta.maxCategories)) {
    return `${count} สายงาน (ไม่จำกัด)`;
  }
  return `${count}/${meta.maxCategories} สายงาน`;
}

export function getSuggestedTechnicianLevel(
  reviewCount: number,
  averageRating: number
): TechnicianLevel {
  let highest: TechnicianLevel = 1;
  for (const tier of TECHNICIAN_LEVELS) {
    if (reviewCount >= tier.minReviews && averageRating >= tier.minRating) {
      highest = tier.level;
    }
  }
  return highest;
}

export function getCustomerLevelInfo(reviews: Pick<Review, 'rating'>[]): {
  summary: RatingSummary;
  currentMeta: CustomerLevelMeta;
  nextMeta: CustomerLevelMeta | null;
} {
  const summary = computeRatingSummary(reviews);
  let currentMeta = CUSTOMER_LEVELS[0];
  for (const tier of CUSTOMER_LEVELS) {
    if (summary.count >= tier.minReviews && summary.average >= tier.minRating) {
      currentMeta = tier;
    }
  }
  const nextMeta =
    currentMeta.level < 5 ? CUSTOMER_LEVELS[currentMeta.level] : null;
  return { summary, currentMeta, nextMeta };
}
