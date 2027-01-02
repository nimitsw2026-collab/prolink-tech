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

export type TechnicianLevel = 1 | 2 | 3 | 4 | 5;

export type JobStatus = 'open' | 'closed';

export type ApplicationStatus = 'pending' | 'accepted' | 'rejected';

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

export interface GeoPoint {
  lat: number;
  lng: number;
  label?: string;
  updatedAt?: string;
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
  baseZoneId?: string;
  baseProvince?: string;
  baseDistrict?: string;
  serviceProvinces?: string[];
  serviceRadiusKm?: number; // 0 = nationwide / unlimited
  location?: GeoPoint;
  experienceYears: number;
  bio: string;
  avatarUrl?: string;
  portfolio: PortfolioItem[];
  status: ApprovalStatus;
  level?: TechnicianLevel;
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
  location?: GeoPoint;
  customerName: string;
  customerPhone: string;
  customerUid?: string;
  status: JobStatus;
  selectedApplicationId?: string;
  selectedTechnicianId?: string;
  selectedTechnicianName?: string;
  updatedAt?: string;
  createdAt: string;
}

export interface JobApplication {
  id: string;
  jobId: string;
  jobOwnerUid?: string;
  technicianId: string;
  technicianName: string;
  technicianPhone?: string;
  technicianLineId?: string;
  applicantUid?: string;
  status?: ApplicationStatus;
  message: string;
  createdAt: string;
}

export type ReviewDirection = 'customer_to_tech' | 'tech_to_customer';

export interface Review {
  id: string;
  jobId: string;
  jobTitle: string;
  direction: ReviewDirection;
  reviewerUid: string;
  reviewerName: string;
  targetType: 'technician' | 'customer';
  targetTechnicianId?: string;
  targetCustomerUid?: string;
  targetName: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  tags?: string[];
  createdAt: string;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'warning';
}
