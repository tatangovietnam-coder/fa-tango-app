export type Language = "vi" | "en";
export type UserRole = "student" | "teacher" | "admin" | "reception";
export type DanceRole = "leader" | "follower" | "both";
export type DanceLevel = "beginner" | "improver" | "intermediate" | "advanced";

export interface StudentProfile {
  id: string;
  studentCode: string;
  fullName: string;
  email: string;
  phone: string;
  birthday: string; // MM-DD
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
  startTime: string;
  endTime: string;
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

export type PassCategory =
  "single" | "first_time" | "session_pack" | "unlimited";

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
  pairClass?: string;
  pairRole?: string;
  userId: string;
  paymentId: string;
  freezeEnd?: string;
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
  status: "pending_activation" | "active" | "frozen" | "expired" | "exhausted";
}

export interface PaymentRecord {
  partnerCode?: string;
  pairRole?: string;
  pairTime?: string;
  discount?: number;
  accountNo: string;
  bankId: string;
  accountName: string;
  approvedAt?: string;
  reviewer?: string;
  bonus: number;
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

export interface MemberRecord extends StudentProfile {}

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
  userId: string;
  passId: string;
  teacher: string;
  id: string;
  classId: string;
  classTitleVi: string;
  classTitleEn: string;
  studentCode: string;
  studentName: string;
  checkedInAt: string;
  method: "qr" | "self" | "manual" | "counter_sale" | "guest";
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
export type Campaign = {
  id: string;
  revision: string;
  slot: "hero" | "partner";
  title: string;
  tagline: string;
  link: string | null;
  active: boolean;
  begins: string | null;
  ends: string | null;
  position: number;
  custom: boolean;
  clicks: number;
};
export type ChangeKind = "discount" | "bonus" | "extend" | "gift";
export type Adjustment = {
  id: string;
  action: ChangeKind;
  actorName: string;
  studentCode: string;
  fullName: string;
  reason: string;
  amount: number;
  createdAt: string;
  beforeValue?: string;
  afterValue?: string;
  target: string;
};

export interface PairTicket {
  id: string;
  classId: string;
  startsAt: string;
  status: PaymentRecord["status"];
  side: "leader" | "follower";
  buyer: string;
  buyerCode: string;
  buyerAt: string | null;
  guest: boolean;
  partner: string | null;
  partnerAt: string | null;
  requestedAt: string | null;
  claimCode: string | null;
  claimant: string | null;
  linkedUser: string | null;
  guestPhone: string | null;
}
