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
  kycStatus?: 'none' | KycStatus;
  kycEntityType?: KycEntityType;
  primaryCategory?: TradeCategory;
  kycRejectionReason?: string;
  updatedAt: string;
}

export type KycEntityType = 'individual' | 'company';

export type KycStatus = 'pending' | 'approved' | 'rejected';

export type KycExperienceRange = '1_3' | '3_5' | '5_plus';

export type KycTeamSizeOption = 'solo' | 'small_2_3' | 'large_4_plus';

export type KycWarrantyOption = '3_months' | '6_months' | '1_year' | 'none';

export interface KycFileRef {
  url: string;
  path: string;
  name: string;
  contentType: string;
}

export interface KycSubmission {
  id: string; // deterministic: techId
  techId: string;
  techName: string;
  ownerUid: string;
  entityType: KycEntityType;
  primaryCategory: TradeCategory;
  serviceArea: string;
  baseProvince?: string;
  baseDistrict?: string;
  phone: string;
  lineId?: string;
  pageUrl?: string;
  // Individual docs (private — Storage path scoped to kyc/{uid}/...)
  idCardFile?: KycFileRef;
  selfieWithIdFile?: KycFileRef;
  // Company docs
  companyCertFile?: KycFileRef;
  vatCertFile?: KycFileRef; // ภ.พ.20 (optional)
  directorIdFile?: KycFileRef;
  // Skill verification docs
  toolPhotos: KycFileRef[];
  portfolioPhotos: KycFileRef[];
  certificateFiles: KycFileRef[];
  // Technical info
  experienceRange: KycExperienceRange;
  preferredBrands: string[];
  teamSizeOption: KycTeamSizeOption;
  warrantyOption: KycWarrantyOption;
  // Review metadata
  status: KycStatus;
  rejectionReason?: string;
  submittedAt: string;
  reviewedAt?: string;
  reviewedByEmail?: string;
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

export type EscrowStatus =
  | 'awaiting_deposit'
  | 'awaiting_verification'
  | 'funded'
  | 'first_released'
  | 'delivery_submitted'
  | 'customer_approved'
  | 'completed'
  | 'disputed'
  | 'refunded';

export interface EscrowSettings {
  bankName: string;
  accountName: string;
  accountNumber: string;
  promptPayId?: string;
  note?: string;
  updatedAt: string;
}

export interface EscrowPayment {
  id: string; // deterministic: jobId
  jobId: string;
  jobTitle: string;
  customerUid: string;
  customerName: string;
  technicianId: string;
  technicianName: string;
  technicianOwnerUid: string;
  totalAmount: number;
  firstTranchePercent: 70;
  firstTrancheAmount: number;
  secondTranchePercent: 30;
  secondTrancheAmount: number;
  status: EscrowStatus;
  depositSlipUrl?: string;
  depositTransferRef?: string;
  depositNote?: string;
  depositSubmittedAt?: string;
  depositVerifiedAt?: string;
  firstReleaseRef?: string;
  firstReleasedAt?: string;
  deliveryNote?: string;
  deliveryProofUrl?: string;
  deliverySubmittedAt?: string;
  customerApprovedAt?: string;
  secondReleaseRef?: string;
  secondReleasedAt?: string;
  disputeReason?: string;
  disputeByRole?: 'customer' | 'technician';
  disputeAt?: string;
  resolutionNote?: string;
  refundedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type MilestoneStage1Status =
  | 'pending_slip'
  | 'pending_tech_confirm'
  | 'pending_admin'
  | 'verified';

export type MilestoneStage2Status =
  | 'locked'
  | 'pending_site_photo'
  | 'pending_slip'
  | 'pending_admin'
  | 'verified';

export type MilestoneStage3Status =
  | 'locked'
  | 'pending_completion_photo'
  | 'pending_slip'
  | 'pending_admin'
  | 'closed';

export type MilestoneOverallStatus = 'in_progress' | 'disputed' | 'completed';

export type PlatformFeeStatus = 'exempt' | 'pending' | 'paid';

export interface MilestoneFileRef {
  url: string;
  path: string;
  name: string;
  contentType: string;
}

export interface MilestoneRecord {
  id: string; // deterministic: jobId
  jobId: string;
  jobTitle: string;
  customerUid: string;
  customerName: string;
  technicianId: string;
  technicianName: string;
  technicianOwnerUid: string;
  totalAmount: number;
  stage1Amount: number; // 30%
  stage2Amount: number; // 40%
  stage3Amount: number; // 30%
  // Platform fee paid by technician
  platformFee?: number;
  platformFeeStatus?: PlatformFeeStatus;
  platformFeeSlip?: MilestoneFileRef;
  platformFeeNote?: string;
  platformFeeSubmittedAt?: string;
  platformFeeVerifiedAt?: string;
  platformFeeVerifiedByEmail?: string;
  // Technician direct payout info (customer transfers directly to tech)
  techBankName?: string;
  techBankAccountName?: string;
  techBankAccountNumber?: string;
  techPromptPayId?: string;
  stage1: {
    status: MilestoneStage1Status;
    slip?: MilestoneFileRef;
    transferNote?: string;
    customerSubmittedAt?: string;
    techConfirmedAt?: string;
    adminVerifiedAt?: string;
    adminVerifiedByEmail?: string;
  };
  stage2: {
    status: MilestoneStage2Status;
    sitePhotos: MilestoneFileRef[];
    techNote?: string;
    techSubmittedAt?: string;
    slip?: MilestoneFileRef;
    transferNote?: string;
    customerSubmittedAt?: string;
    adminVerifiedAt?: string;
    adminVerifiedByEmail?: string;
  };
  stage3: {
    status: MilestoneStage3Status;
    completionPhotos: MilestoneFileRef[];
    warrantyNote?: string;
    techSubmittedAt?: string;
    slip?: MilestoneFileRef;
    transferNote?: string;
    customerSubmittedAt?: string;
    adminClosedAt?: string;
    adminClosedByEmail?: string;
  };
  overallStatus: MilestoneOverallStatus;
  disputeReason?: string;
  disputeByRole?: 'customer' | 'technician';
  disputeAt?: string;
  adminNote?: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type MembershipBillingCycle = 'monthly' | 'yearly';

export type MembershipOrderStatus = 'pending' | 'approved' | 'rejected';

export interface PlatformPaymentSettings {
  promptPayId: string;
  accountName: string;
  bankName?: string;
  bankAccountNumber?: string;
  note?: string;
  updatedAt: string;
}

export interface MembershipOrder {
  id: string;
  techId: string;
  techName: string;
  ownerUid: string;
  currentLevel: TechnicianLevel;
  targetLevel: TechnicianLevel;
  billingCycle: MembershipBillingCycle;
  amount: number;
  slip: MilestoneFileRef;
  transferRef?: string;
  note?: string;
  avgRatingAtSubmission?: number;
  reviewCountAtSubmission?: number;
  status: MembershipOrderStatus;
  rejectionReason?: string;
  submittedAt: string;
  reviewedAt?: string;
  reviewedByEmail?: string;
  updatedAt: string;
}

export type ChatRoomType = 'job_pair' | 'support_customer' | 'support_tech';

export type ChatSenderRole = 'customer' | 'technician' | 'admin';

export interface ChatRoom {
  id: string; // deterministic: job_{jobId} | support_c_{uid} | support_t_{uid}
  type: ChatRoomType;
  title: string;
  jobId?: string;
  jobTitle?: string;
  hasDispute?: boolean;
  customerUid?: string;
  customerName?: string;
  technicianId?: string;
  technicianOwnerUid?: string;
  technicianName?: string;
  lastMessageText?: string;
  lastMessageSenderRole?: ChatSenderRole;
  lastMessageAt?: string;
  unreadByCustomer?: number;
  unreadByTechnician?: number;
  unreadByAdmin?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderUid: string;
  senderRole: ChatSenderRole;
  senderName: string;
  text: string;
  attachment?: MilestoneFileRef;
  createdAt: string;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'warning';
}
