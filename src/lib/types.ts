export type Language = "vi" | "en";
export type UserRole = "student" | "teacher" | "admin";
export type DanceRole = "leader" | "follower" | "both";
export type DanceLevel = "beginner" | "improver" | "intermediate" | "advanced";

export interface StudentProfile {
  id: string;
  studentCode: string;
  fullName: string;
  email: string;
  phone: string;
  birthday: string; // YYYY-MM-DD
  role: UserRole;
  danceRole: DanceRole;
  level: DanceLevel;
  remainingCredits: number;
  creditsExpiresAt: string;
  totalAttended: number;
  currentStreak: number;
  qrToken: string;
  lastAttendedDaysAgo: number;
}

export interface TangoClass {
  id: string;
  titleVi: string;
  titleEn: string;
  level: DanceLevel | "all_levels";
  classType: "class" | "practilonga" | "milonga" | "workshop";
  teacherName: string;
  dayLabelVi: string;
  dayLabelEn: string;
  timeRange: string;
  location: string;
  maxLeaders: number;
  maxFollowers: number;
  enrolledLeaders: number;
  enrolledFollowers: number;
  creditCost: number;
}

export type PassCategory = "single" | "first_time" | "session_pack" | "unlimited";

export interface PackagePlan {
  id: string;
  code: string;
  category: PassCategory;
  nameVi: string;
  nameEn: string;
  priceVnd: number;
  effectiveRateVnd: number;
  savingsPercent?: number;
  savingsVnd?: number;
  credits: number | null; // null = Unlimited Wednesdays
  durationDays: number;
  validityVi: string;
  validityEn: string;
  bestForVi: string;
  bestForEn: string;
  freezeDaysAllowed: number; // e.g., 14 days for 6-Month Unlimited
  oneTimeOnly?: boolean; // e.g., First-Time Pass
  badgeVi?: string;
  badgeEn?: string;
  isPopular?: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface PromotionOffer {
  id: string;
  code: string;
  titleVi: string;
  titleEn: string;
  discountType: "percent" | "fixed_vnd" | "bonus_session";
  discountValue: number;
  minPackageCategory?: PassCategory | "all";
  validUntil: string;
  isActive: boolean;
}

export interface SkillEvaluation {
  id: string;
  date: string;
  teacherName: string;
  posture: number;
  embrace: number;
  walk: number;
  musicality: number;
  connection: number;
  noteVi: string;
  noteEn: string;
}

export interface UserPassRecord {
  id: string;
  packageId: string;
  packageCode: string;
  nameVi: string;
  nameEn: string;
  category: PassCategory;
  remainingCredits: number | null; // null = Unlimited
  totalCredits: number | null;
  durationDays: number;
  startsAt: string | null; // null until first QR check-in
  expiresAt: string | null;
  freezeDaysAllowed: number;
  freezeUsed: boolean;
  status: "pending_activation" | "active" | "frozen" | "expired";
}

export interface PaymentRecord {
  id: string;
  userId: string;
  studentCode: string;
  studentName: string;
  studentEmail?: string;
  studentPhone?: string;
  packageId: string;
  packageCode: string;
  packageNameVi: string;
  packageNameEn: string;
  amountVnd: number;
  promoCode?: string;
  transferCode: string;
  bankRefCode?: string;
  verificationMode?: "auto_verified" | "manual_verified" | "pending";
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

export interface MemberRecord {
  id: string;
  studentCode: string;
  fullName: string;
  email: string;
  phone: string;
  birthday: string;
  role: UserRole;
  danceRole: DanceRole;
  level: DanceLevel;
  qrToken: string;
  activePassNameVi: string;
  activePassNameEn: string;
  passStatus: "pending_activation" | "active" | "frozen" | "expired" | "none";
  remainingCredits: number | null; // null = Unlimited
  expiresAt: string | null;
  totalAttended: number;
  attendedDates: string[];
  lastCheckInAt: string | null;
}

export interface EnrollmentRecord {
  classId: string;
  danceRole: "leader" | "follower";
  partnerName?: string;
  status: "confirmed" | "waitlist";
}

export interface StudioSettings {
  studioName: string;
  venueName: string;
  venueAddress: string;
  bankId: string;
  bankAccountNo: string;
  bankAccountName: string;
}

export interface AttendanceRecord {
  id: string;
  classId: string;
  classTitleVi: string;
  classTitleEn: string;
  studentCode: string;
  studentName: string;
  checkedInAt: string;
  method: "qr" | "manual" | "counter_sale";
  noteVi: string;
  noteEn: string;
}

export interface ClassRecap {
  id: string;
  classId: string;
  classTitleVi: string;
  classTitleEn: string;
  date: string;
  teacherName: string;
  summaryVi: string;
  summaryEn: string;
  keyPointsVi: string[];
  keyPointsEn: string[];
  videoUrl: string;
}

export interface StudentFeedback {
  id: string;
  classId: string;
  rating: number;
  pace: "too_slow" | "just_right" | "too_fast";
  comment: string;
  createdAt: string;
}
