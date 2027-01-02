import { TechnicianLevel } from '../types';

export interface TechnicianLevelMeta {
  level: TechnicianLevel;
  shortLabel: string;
  name: string;
  maxCategories: number; // Infinity for unlimited
  limitLabel: string;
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
    description: 'ระดับสูงสุด รับงานได้ทุกสายงานในระบบพร้อมความน่าเชื่อถือสูงสุด',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
    accentTextClass: 'text-amber-700',
    borderClass: 'border-amber-300',
    bgClass: 'bg-amber-50/70',
  },
];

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
