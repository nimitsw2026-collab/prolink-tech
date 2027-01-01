export type UserRole = 'customer' | 'technician' | 'admin';

export type TradeCategory =
  | 'network'
  | 'cctv'
  | 'computer'
  | 'access_control'
  | 'electrical'
  | 'telephone'
  | 'fire_alarm'
  | 'solar_cell'
  | 'led_tv';

export interface UpcomingCategoryMeta {
  id: string;
  label: string;
  englishName: string;
  subtitle: string;
}

export type TechnicianType = 'individual' | 'team';

export type ApprovalStatus = 'approved' | 'pending' | 'suspended';

export type JobStatus = 'open' | 'closed';

export interface CategoryMeta {
  id: TradeCategory;
  label: string;
  shortLabel: string;
  englishName: string;
  sampleImage: string;
}

export interface PortfolioItem {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  completedYear: string;
}

export interface TechnicianProfile {
  id: string;
  name: string;
  type: TechnicianType;
  teamSize: number; // 1 for individual, 2-10 for team
  categories: TradeCategory[];
  phone: string;
  lineId?: string;
  serviceArea: string;
  experienceYears: number;
  bio: string;
  avatarUrl?: string;
  portfolio: PortfolioItem[];
  status: ApprovalStatus;
  featured: boolean;
  ownerUid?: string;
  updatedAt: string;
}

export interface JobPost {
  id: string;
  title: string;
  category: TradeCategory;
  preferredType: 'any' | TechnicianType;
  description: string;
  budget: number;
  budgetNote?: string;
  province: string;
  customerName: string;
  customerPhone: string;
  customerUid?: string;
  status: JobStatus;
  createdAt: string;
}

export interface JobApplication {
  id: string;
  jobId: string;
  technicianId: string;
  technicianName: string;
  applicantUid?: string;
  message: string;
  createdAt: string;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'warning';
}
