"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  AttendanceRecord,
  ClassRecap,
  DanceRole,
  EnrollmentRecord,
  Language,
  MemberRecord,
  PackagePlan,
  PaymentRecord,
  PromotionOffer,
  SkillEvaluation,
  StudentFeedback,
  StudentProfile,
  StudioSettings,
  TangoClass,
  UserPassRecord,
  UserRole,
} from "@/lib/types";
import { getTranslation } from "@/lib/i18n";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import {
  DEMO_STUDENT,
  SEED_CLASSES,
  SEED_EVALUATIONS,
  SEED_MEMBERS,
  SEED_PACKAGES,
  SEED_PROMOTIONS,
} from "@/lib/seedData";

export interface CheckInResult {
  ok: boolean;
  studentName: string;
  studentCode: string;
  activatedNow?: boolean;
  needsCounterSale?: boolean;
  messageVi: string;
  messageEn: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  birthday: string;
  danceRole: DanceRole;
}

interface AppContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  toggleLang: () => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  t: ReturnType<typeof getTranslation>;

  // Auth & Role-based access (null = Guest)
  currentUser: StudentProfile | null;
  role: UserRole; // derived from currentUser?.role ?? 'student'
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  authModalMode: "register" | "login";
  setAuthModalMode: (mode: "register" | "login") => void;
  profileModalOpen: boolean;
  setProfileModalOpen: (open: boolean) => void;
  registerAccount: (payload: RegisterPayload) => Promise<{ ok: boolean; error?: string }>;
  loginAccount: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logoutAccount: () => void;

  // Dynamic domain state
  members: MemberRecord[];
  classes: TangoClass[];
  enrollments: EnrollmentRecord[];
  bookClass: (classId: string, danceRole: "leader" | "follower", partnerName?: string) => void;
  cancelBooking: (classId: string) => void;
  packages: PackagePlan[];
  addPackage: (pkg: Omit<PackagePlan, "id" | "sortOrder">) => void;
  togglePackageActive: (id: string) => void;
  promotions: PromotionOffer[];
  addPromotion: (promo: Omit<PromotionOffer, "id">) => void;
  userPasses: UserPassRecord[];
  hasUsedFirstTime: boolean;
  requestFreeze: (passId: string) => void;
  payments: PaymentRecord[];
  submitPayment: (
    pkg: PackagePlan,
    finalAmount: number,
    transferCode: string,
    promoCode?: string,
    bankRefCode?: string
  ) => { autoVerified: boolean };
  approvePayment: (paymentId: string) => void;
  studioSettings: StudioSettings;
  updateStudioSettings: (settings: StudioSettings) => void;

  // Attendance, Recaps, Feedback & Evaluations
  attendanceLogs: AttendanceRecord[];
  checkInByQr: (qrTokenOrCode: string, classId: string, method?: "qr" | "manual") => CheckInResult;
  counterSaleAndCheckIn: (studentName: string, passType: "FIRST80" | "WALKIN", classId: string) => void;
  classRecaps: ClassRecap[];
  addClassRecap: (recap: Omit<ClassRecap, "id" | "date">) => void;
  studentFeedbacks: StudentFeedback[];
  submitStudentFeedback: (fb: Omit<StudentFeedback, "id" | "createdAt">) => void;
  evaluations: SkillEvaluation[];
  addTeacherEvaluation: (ev: Omit<SkillEvaluation, "id" | "date">) => void;

  // AI Concierge & Checkout Jump (gating login if guest)
  conciergeOpen: boolean;
  setConciergeOpen: (open: boolean) => void;
  selectedPackageIdForCheckout: string | null;
  setSelectedPackageIdForCheckout: (id: string | null) => void;
  requestPackageCheckout: (packageId: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEMO_ACCOUNTS: Record<string, StudentProfile> = {
  "minhanh@tatango.vn": DEMO_STUDENT,
  "teacher@tatango.vn": {
    id: "tch-001",
    studentCode: "TT-GV01",
    fullName: "Maestro Ta.Tango",
    email: "teacher@tatango.vn",
    phone: "0909 888 777",
    birthday: "1988-05-12",
    role: "teacher",
    danceRole: "leader",
    level: "advanced",
    remainingCredits: 99,
    creditsExpiresAt: "2028-12-31",
    totalAttended: 120,
    currentStreak: 30,
    qrToken: "TATANGO-TEACHER-01",
    lastAttendedDaysAgo: 0,
  },
  "admin@tatango.vn": {
    id: "adm-001",
    studentCode: "TT-ADMIN",
    fullName: "Tạ Quốc Dũng (Admin)",
    email: "admin@tatango.vn",
    phone: "0903 518 724",
    birthday: "1985-01-10",
    role: "admin",
    danceRole: "leader",
    level: "advanced",
    remainingCredits: 99,
    creditsExpiresAt: "2028-12-31",
    totalAttended: 200,
    currentStreak: 45,
    qrToken: "TATANGO-ADMIN-01",
    lastAttendedDaysAgo: 0,
  },
};

const INITIAL_PASSES: UserPassRecord[] = [
  {
    id: "up-1",
    packageId: "pkg-10-sessions",
    packageCode: "PACK10",
    nameVi: "Gói 10 Buổi",
    nameEn: "10-Session Pass",
    category: "session_pack",
    remainingCredits: 2,
    totalCredits: 10,
    durationDays: 90,
    startsAt: "2026-10-15",
    expiresAt: "2027-01-13",
    freezeDaysAllowed: 0,
    freezeUsed: false,
    status: "active",
  },
];

const INITIAL_PAYMENTS: PaymentRecord[] = [
  {
    id: "pay-demo-1",
    userId: "stu-002",
    studentCode: "TT-0142",
    studentName: "David Trần",
    studentEmail: "david.tran@gmail.com",
    studentPhone: "0919 445 889",
    packageId: "pkg-3m-unlimited",
    packageCode: "UNL3M",
    packageNameVi: "Gói Không Giới Hạn 3 Tháng",
    packageNameEn: "Three-Month Pass (Unlimited)",
    amountVnd: 1150000,
    transferCode: "TATANGO TT0142 UNL3M",
    bankRefCode: "ACB99284102",
    verificationMode: "pending",
    status: "pending",
    createdAt: "2026-12-16 10:40",
  },
];

const INITIAL_SETTINGS: StudioSettings = {
  studioName: "Ta.Tango — Wednesday Practilonga",
  venueName: "CECI Dance Studio",
  venueAddress: "CECI · 8:00–11:00 PM Every Wednesday",
  bankId: "ACB",
  bankAccountNo: "35187249",
  bankAccountName: "TA QUOC DUNG",
};

const INITIAL_RECAPS: ClassRecap[] = [
  {
    id: "recap-1",
    classId: "cls-wed-practilonga",
    classTitleVi: "Wednesday Practilonga — Kết nối & Cảm nhạc",
    classTitleEn: "Wednesday Practilonga — Connection & Musicality",
    date: "2026-12-10",
    teacherName: "Maestro Ta.Tango",
    summaryVi:
      "Tập trung vào bước đi trên trục vững và lắng nghe nhịp chậm của dàn nhạc Carlos Di Sarli.",
    summaryEn:
      "Focused on grounded walking axis and listening to Carlos Di Sarli's lyrical phrasing.",
    keyPointsVi: [
      "Giữ trọng tâm hơi đổ nhẹ về phía bạn nhảy",
      "Thu chân trụ khép kín trước khi mở bước mới",
      "Tạo khoảng dừng (Pausa) tự nhiên ở cuối câu nhạc",
    ],
    keyPointsEn: [
      "Keep a gentle forward intention toward your partner's chest",
      "Collect the free leg completely before projecting the next step",
      "Use natural Pausa at the end of musical phrases",
    ],
    videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  },
];

const INITIAL_ATTENDANCE: AttendanceRecord[] = [
  {
    id: "att-1",
    classId: "cls-wed-practilonga",
    classTitleVi: "Wednesday Practilonga — Kết nối & Cảm nhạc",
    classTitleEn: "Wednesday Practilonga — Connection & Musicality",
    studentCode: DEMO_STUDENT.studentCode,
    studentName: DEMO_STUDENT.fullName,
    checkedInAt: "2026-12-10 20:05",
    method: "qr",
    noteVi: "Gói 10 Buổi (trừ 1 buổi)",
    noteEn: "10-Session Pass (-1 credit)",
  },
];

function addDaysIso(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Language>("vi");
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<string>("home");

  // Auth State (starts as null = Guest on clean landing page!)
  const [currentUser, setCurrentUser] = useState<StudentProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<"register" | "login">("register");
  const [profileModalOpen, setProfileModalOpen] = useState<boolean>(false);
  const [pendingPkgAfterAuth, setPendingPkgAfterAuth] = useState<string | null>(null);

  const [members, setMembers] = useState<MemberRecord[]>(SEED_MEMBERS);
  const [classes, setClasses] = useState<TangoClass[]>(SEED_CLASSES);
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([
    { classId: "cls-wed-practilonga", danceRole: "follower", status: "confirmed" },
  ]);
  const [packages, setPackages] = useState<PackagePlan[]>(SEED_PACKAGES);
  const [promotions, setPromotions] = useState<PromotionOffer[]>(SEED_PROMOTIONS);
  const [userPasses, setUserPasses] = useState<UserPassRecord[]>(INITIAL_PASSES);
  const [hasUsedFirstTime, setHasUsedFirstTime] = useState<boolean>(false);
  const [payments, setPayments] = useState<PaymentRecord[]>(INITIAL_PAYMENTS);
  const [studioSettings, setStudioSettings] = useState<StudioSettings>(INITIAL_SETTINGS);

  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceRecord[]>(INITIAL_ATTENDANCE);
  const [classRecaps, setClassRecaps] = useState<ClassRecap[]>(INITIAL_RECAPS);
  const [studentFeedbacks, setStudentFeedbacks] = useState<StudentFeedback[]>([]);
  const [evaluations, setEvaluations] = useState<SkillEvaluation[]>(SEED_EVALUATIONS);

  const [conciergeOpen, setConciergeOpen] = useState<boolean>(false);
  const [selectedPackageIdForCheckout, setSelectedPackageIdForCheckout] = useState<string | null>(
    null
  );

  const role: UserRole = currentUser?.role ?? "student";

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add("dark");
    else root.classList.remove("dark");
  }, [darkMode]);

  // Live Supabase Sync: fetch active packages, promotions & studio bank settings on load
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let cancelled = false;
    (async () => {
      try {
        const [{ data: pkgRows }, { data: promoRows }, { data: settingsRow }] =
          await Promise.all([
            supabase.from("packages").select("*").order("sort_order", { ascending: true }),
            supabase.from("promotions").select("*").eq("is_active", true),
            supabase.from("studio_settings").select("*").eq("id", 1).maybeSingle(),
          ]);

        if (cancelled) return;

        if (pkgRows && pkgRows.length > 0) {
          setPackages(
            pkgRows.map((r) => ({
              id: r.id,
              code: r.code,
              category: r.category,
              nameVi: r.name_vi,
              nameEn: r.name_en,
              priceVnd: r.price_vnd,
              effectiveRateVnd: r.effective_rate_vnd,
              savingsPercent: r.savings_percent ? Number(r.savings_percent) : undefined,
              credits: r.credits,
              durationDays: r.duration_days,
              validityVi: r.validity_vi,
              validityEn: r.validity_en,
              bestForVi: r.best_for_vi,
              bestForEn: r.best_for_en,
              freezeDaysAllowed: r.freeze_days_allowed ?? 0,
              oneTimeOnly: Boolean(r.one_time_only),
              badgeVi: r.badge_vi ?? undefined,
              badgeEn: r.badge_en ?? undefined,
              isPopular: Boolean(r.is_popular),
              isActive: Boolean(r.is_active),
              sortOrder: r.sort_order ?? 0,
            }))
          );
        }

        if (promoRows && promoRows.length > 0) {
          setPromotions(
            promoRows.map((p) => ({
              id: p.id,
              code: p.code,
              titleVi: p.title_vi,
              titleEn: p.title_en,
              discountType: p.discount_type,
              discountValue: p.discount_value,
              validUntil: p.valid_until,
              isActive: Boolean(p.is_active),
            }))
          );
        }

        if (settingsRow) {
          setStudioSettings({
            studioName: "Ta.Tango — Wednesday Practilonga",
            venueName: settingsRow.venue_name,
            venueAddress: settingsRow.venue_address,
            bankId: settingsRow.bank_id,
            bankAccountNo: settingsRow.bank_account_no,
            bankAccountName: settingsRow.bank_account_name,
          });
        }
      } catch {
        // Smooth fallback to seed data
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleLang = () => setLang((prev) => (prev === "vi" ? "en" : "vi"));
  const toggleDarkMode = () => setDarkMode((prev) => !prev);
  const t = getTranslation(lang);

  // Triggered when clicking "Register Pass" on Landing Home
  const requestPackageCheckout = (packageId: string) => {
    if (!currentUser) {
      setPendingPkgAfterAuth(packageId);
      setAuthModalMode("register");
      setAuthModalOpen(true);
      return;
    }
    setSelectedPackageIdForCheckout(packageId);
    setActiveTab("home");
  };

  const registerAccount = async (
    payload: RegisterPayload
  ): Promise<{ ok: boolean; error?: string }> => {
    const cleanEmail = payload.email.trim().toLowerCase();
    if (!payload.fullName.trim() || !cleanEmail || !payload.phone.trim() || !payload.password || !payload.birthday) {
      return {
        ok: false,
        error:
          lang === "vi"
            ? "Vui lòng điền đầy đủ Họ tên, Email, SĐT, Mật khẩu và Ngày sinh."
            : "Please fill in Full Name, Email, Phone, Password, and Birthday.",
      };
    }

    const codeNum = Math.floor(200 + Math.random() * 799);
    const studentCode = `TT-0${codeNum}`;
    const newId = `stu-${Date.now()}`;
    const qrToken = `TATANGO-${studentCode.replace("-", "")}-${Math.random()
      .toString(36)
      .slice(2, 8)
      .toUpperCase()}`;

    // Best-effort real Supabase Auth signup when configured
    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.auth.signUp({
          email: cleanEmail,
          password: payload.password,
          options: {
            data: {
              full_name: payload.fullName.trim(),
              phone: payload.phone.trim(),
              birthday: payload.birthday,
              dance_role: payload.danceRole,
              student_code: studentCode,
            },
          },
        });
      } catch {
        // Proceed with local state seamlessly if email rate-limited
      }
    }

    const newUser: StudentProfile = {
      id: newId,
      studentCode,
      fullName: payload.fullName.trim(),
      email: cleanEmail,
      phone: payload.phone.trim(),
      birthday: payload.birthday,
      role: "student",
      danceRole: payload.danceRole,
      level: "beginner",
      remainingCredits: 0,
      creditsExpiresAt: "",
      totalAttended: 0,
      currentStreak: 0,
      qrToken,
      lastAttendedDaysAgo: 0,
    };

    const newMember: MemberRecord = {
      id: newId,
      studentCode,
      fullName: newUser.fullName,
      email: cleanEmail,
      phone: newUser.phone,
      birthday: newUser.birthday,
      role: "student",
      danceRole: newUser.danceRole,
      level: "beginner",
      qrToken,
      activePassNameVi: "Chưa mua gói",
      activePassNameEn: "No active pass",
      passStatus: "none",
      remainingCredits: 0,
      expiresAt: null,
      totalAttended: 0,
      attendedDates: [],
      lastCheckInAt: null,
    };

    setCurrentUser(newUser);
    setMembers((prev) => [newMember, ...prev]);
    setUserPasses([]);
    setAuthModalOpen(false);
    setActiveTab("home");

    if (pendingPkgAfterAuth) {
      setSelectedPackageIdForCheckout(pendingPkgAfterAuth);
      setPendingPkgAfterAuth(null);
    }

    return { ok: true };
  };

  const loginAccount = async (
    email: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return {
        ok: false,
        error:
          lang === "vi"
            ? "Vui lòng nhập email và mật khẩu."
            : "Please enter your email and password.",
      };
    }

    // Check built-in role-separated accounts (Student / Teacher / Admin)
    const preset = DEMO_ACCOUNTS[cleanEmail];
    if (preset) {
      setCurrentUser(preset);
      if (preset.id === DEMO_STUDENT.id) setUserPasses(INITIAL_PASSES);
      setAuthModalOpen(false);
      // Keep Home intact for students; teachers/admins stay on clean Home and can open their role tabs anytime
      setActiveTab("home");
      if (pendingPkgAfterAuth) {
        setSelectedPackageIdForCheckout(pendingPkgAfterAuth);
        setPendingPkgAfterAuth(null);
      }
      return { ok: true };
    }

    // Check newly registered member in current session
    const foundMember = members.find((m) => m.email.toLowerCase() === cleanEmail);
    if (foundMember) {
      setCurrentUser({
        id: foundMember.id,
        studentCode: foundMember.studentCode,
        fullName: foundMember.fullName,
        email: foundMember.email,
        phone: foundMember.phone,
        birthday: foundMember.birthday,
        role: foundMember.role,
        danceRole: foundMember.danceRole,
        level: foundMember.level,
        remainingCredits: foundMember.remainingCredits ?? 0,
        creditsExpiresAt: foundMember.expiresAt ?? "",
        totalAttended: foundMember.totalAttended,
        currentStreak: 1,
        qrToken: foundMember.qrToken,
        lastAttendedDaysAgo: 0,
      });
      setAuthModalOpen(false);
      setActiveTab("home");
      if (pendingPkgAfterAuth) {
        setSelectedPackageIdForCheckout(pendingPkgAfterAuth);
        setPendingPkgAfterAuth(null);
      }
      return { ok: true };
    }

    // Try real Supabase Auth signInWithPassword
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (!error && data.user) {
        const meta = data.user.user_metadata || {};
        setCurrentUser({
          id: data.user.id,
          studentCode: meta.student_code || "TT-0999",
          fullName: meta.full_name || cleanEmail.split("@")[0],
          email: cleanEmail,
          phone: meta.phone || "",
          birthday: meta.birthday || "",
          role: (meta.role as UserRole) || "student",
          danceRole: (meta.dance_role as DanceRole) || "follower",
          level: "beginner",
          remainingCredits: 0,
          creditsExpiresAt: "",
          totalAttended: 0,
          currentStreak: 0,
          qrToken: `TATANGO-${data.user.id.slice(0, 8).toUpperCase()}`,
          lastAttendedDaysAgo: 0,
        });
        setAuthModalOpen(false);
        setActiveTab("home");
        if (pendingPkgAfterAuth) {
          setSelectedPackageIdForCheckout(pendingPkgAfterAuth);
          setPendingPkgAfterAuth(null);
        }
        return { ok: true };
      }
    }

    return {
      ok: false,
      error:
        lang === "vi"
          ? "Email chưa tồn tại hoặc sai mật khẩu. Hãy đăng ký tài khoản mới hoặc chọn tài khoản mẫu bên dưới."
          : "Account not found or wrong password. Register a new account or pick a demo account below.",
    };
  };

  const logoutAccount = () => {
    if (isSupabaseConfigured && supabase) {
      void supabase.auth.signOut();
    }
    setCurrentUser(null);
    setProfileModalOpen(false);
    setActiveTab("home");
  };

  const assignPassToUser = (userId: string, studentCode: string, pkg: PackagePlan) => {
    const newPass: UserPassRecord = {
      id: `up-${Date.now()}`,
      packageId: pkg.id,
      packageCode: pkg.code,
      nameVi: pkg.nameVi,
      nameEn: pkg.nameEn,
      category: pkg.category,
      remainingCredits: pkg.credits,
      totalCredits: pkg.credits,
      durationDays: pkg.durationDays,
      startsAt: null,
      expiresAt: null,
      freezeDaysAllowed: pkg.freezeDaysAllowed,
      freezeUsed: false,
      status: "pending_activation",
    };

    if (currentUser && (currentUser.id === userId || currentUser.studentCode === studentCode)) {
      setUserPasses((prev) => [newPass, ...prev]);
    }

    // Automatically update Admin Member Tracker!
    setMembers((prev) =>
      prev.map((m) =>
        m.id === userId || m.studentCode === studentCode
          ? {
              ...m,
              activePassNameVi: pkg.nameVi,
              activePassNameEn: pkg.nameEn,
              passStatus: "pending_activation",
              remainingCredits: pkg.credits,
              expiresAt: null,
            }
          : m
      )
    );
  };

  const submitPayment = (
    pkg: PackagePlan,
    finalAmount: number,
    transferCode: string,
    promoCode?: string,
    bankRefCode?: string
  ): { autoVerified: boolean } => {
    const actor = currentUser || DEMO_STUDENT;
    const cleanRef = (bankRefCode || "").trim().toUpperCase();
    // Auto-verify transaction when user supplies a valid bank transaction reference (6+ alphanumeric chars)
    const autoVerified = /^[A-Z0-9]{6,}$/.test(cleanRef);

    const record: PaymentRecord = {
      id: `pay-${Date.now()}`,
      userId: actor.id,
      studentCode: actor.studentCode,
      studentName: actor.fullName,
      studentEmail: actor.email,
      studentPhone: actor.phone,
      packageId: pkg.id,
      packageCode: pkg.code,
      packageNameVi: pkg.nameVi,
      packageNameEn: pkg.nameEn,
      amountVnd: finalAmount,
      promoCode,
      transferCode,
      bankRefCode: cleanRef || undefined,
      verificationMode: autoVerified ? "auto_verified" : "pending",
      status: autoVerified ? "approved" : "pending",
      createdAt: new Date().toLocaleString("vi-VN"),
    };

    setPayments((prev) => [record, ...prev]);
    if (pkg.oneTimeOnly) setHasUsedFirstTime(true);

    if (autoVerified) {
      assignPassToUser(actor.id, actor.studentCode, pkg);
    }

    return { autoVerified };
  };

  const approvePayment = (paymentId: string) => {
    const pay = payments.find((p) => p.id === paymentId);
    if (!pay || pay.status !== "pending") return;

    setPayments((prev) =>
      prev.map((p) =>
        p.id === paymentId
          ? { ...p, status: "approved", verificationMode: "manual_verified" }
          : p
      )
    );

    const pkg = packages.find((p) => p.id === pay.packageId || p.code === pay.packageCode);
    if (pkg) {
      assignPassToUser(pay.userId, pay.studentCode, pkg);
    }
  };

  const bookClass = (
    classId: string,
    danceRole: "leader" | "follower",
    partnerName?: string
  ) => {
    const target = classes.find((c) => c.id === classId);
    if (!target || enrollments.some((e) => e.classId === classId)) return;

    const isFull =
      danceRole === "leader"
        ? target.enrolledLeaders >= target.maxLeaders
        : target.enrolledFollowers >= target.maxFollowers;
    const status: "confirmed" | "waitlist" = isFull ? "waitlist" : "confirmed";

    setEnrollments((prev) => [
      ...prev,
      { classId, danceRole, partnerName: partnerName?.trim() || undefined, status },
    ]);

    if (status === "confirmed") {
      setClasses((prev) =>
        prev.map((c) =>
          c.id === classId
            ? {
                ...c,
                enrolledLeaders:
                  danceRole === "leader" ? c.enrolledLeaders + 1 : c.enrolledLeaders,
                enrolledFollowers:
                  danceRole === "follower" ? c.enrolledFollowers + 1 : c.enrolledFollowers,
              }
            : c
        )
      );
    }
  };

  const cancelBooking = (classId: string) => {
    const existing = enrollments.find((e) => e.classId === classId);
    if (!existing) return;
    setEnrollments((prev) => prev.filter((e) => e.classId !== classId));
    if (existing.status === "confirmed") {
      setClasses((prev) =>
        prev.map((c) =>
          c.id === classId
            ? {
                ...c,
                enrolledLeaders:
                  existing.danceRole === "leader"
                    ? Math.max(0, c.enrolledLeaders - 1)
                    : c.enrolledLeaders,
                enrolledFollowers:
                  existing.danceRole === "follower"
                    ? Math.max(0, c.enrolledFollowers - 1)
                    : c.enrolledFollowers,
              }
            : c
        )
      );
    }
  };

  const addPackage = (pkg: Omit<PackagePlan, "id" | "sortOrder">) => {
    setPackages((prev) => [
      ...prev,
      { ...pkg, id: `pkg-${Date.now()}`, sortOrder: prev.length + 1 },
    ]);
  };

  const togglePackageActive = (id: string) => {
    setPackages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, isActive: !p.isActive } : p))
    );
  };

  const addPromotion = (promo: Omit<PromotionOffer, "id">) => {
    setPromotions((prev) => [...prev, { ...promo, id: `promo-${Date.now()}` }]);
  };

  const requestFreeze = (passId: string) => {
    setUserPasses((prev) =>
      prev.map((p) =>
        p.id === passId && p.freezeDaysAllowed > 0 && !p.freezeUsed
          ? { ...p, freezeUsed: true, status: "frozen" }
          : p
      )
    );
  };

  // Smart QR Check-In — updates both UserPass and Admin Member Tracker!
  const checkInByQr = (
    qrTokenOrCode: string,
    classId: string,
    method: "qr" | "manual" = "qr"
  ): CheckInResult => {
    const cls = classes.find((c) => c.id === classId) || classes[0];
    const token = qrTokenOrCode.trim().toUpperCase();

    if (token === "GUEST-NEW" || token === "EXPIRED") {
      return {
        ok: false,
        studentName: token === "GUEST-NEW" ? "Alex Pham (Khách mới)" : "Hải Nam (Hết buổi)",
        studentCode: token === "GUEST-NEW" ? "NEW-GUEST" : "TT-0099",
        needsCounterSale: true,
        messageVi:
          "Khách mới chưa có gói! Chọn bán nhanh First-Time 80k hoặc Walk-In 130k bên dưới.",
        messageEn:
          "Newcomer with no active pass! Use Quick Counter Sale (80k First-Time / 130k Walk-In) below.",
      };
    }

    const matchedMember =
      members.find(
        (m) =>
          m.qrToken.toUpperCase() === token ||
          m.studentCode.toUpperCase() === token
      ) || members[0];

    if (
      !matchedMember ||
      matchedMember.passStatus === "none" ||
      matchedMember.passStatus === "expired" ||
      (matchedMember.remainingCredits !== null && matchedMember.remainingCredits <= 0)
    ) {
      return {
        ok: false,
        studentName: matchedMember?.fullName || "Học viên",
        studentCode: matchedMember?.studentCode || token,
        needsCounterSale: true,
        messageVi: "Học viên chưa có gói hoặc đã hết buổi! Dùng Bán vé tại quầy bên dưới.",
        messageEn: "No active pass or 0 credits left! Use Counter Sale below.",
      };
    }

    const activatedNow = matchedMember.passStatus === "pending_activation";
    const newExpiry = activatedNow ? addDaysIso(90) : matchedMember.expiresAt;
    const nextCredits =
      matchedMember.remainingCredits === null
        ? null
        : Math.max(0, matchedMember.remainingCredits - 1);

    const timestamp = `${new Date().toISOString().slice(0, 10)} ${new Date().toLocaleTimeString(
      "vi-VN",
      { hour: "2-digit", minute: "2-digit" }
    )}`;

    // Update Admin Member Tracker
    setMembers((prev) =>
      prev.map((m) =>
        m.id === matchedMember.id
          ? {
              ...m,
              passStatus: "active",
              expiresAt: newExpiry,
              remainingCredits: nextCredits,
              totalAttended: m.totalAttended + 1,
              attendedDates: [`${timestamp} (${method.toUpperCase()})`, ...m.attendedDates],
              lastCheckInAt: timestamp,
            }
          : m
      )
    );

    // Sync active student pass if matching current user
    setUserPasses((prev) =>
      prev.map((p, idx) =>
        idx === 0
          ? {
              ...p,
              status: "active",
              expiresAt: newExpiry,
              remainingCredits: nextCredits,
            }
          : p
      )
    );

    const noteVi =
      nextCredits === null
        ? `${matchedMember.activePassNameVi} (Unlimited · Hạn ${newExpiry})`
        : `${matchedMember.activePassNameVi} (Còn ${nextCredits} buổi)`;
    const noteEn =
      nextCredits === null
        ? `${matchedMember.activePassNameEn} (Unlimited · Exp ${newExpiry})`
        : `${matchedMember.activePassNameEn} (${nextCredits} left)`;

    setAttendanceLogs((prev) => [
      {
        id: `att-${Date.now()}`,
        classId: cls.id,
        classTitleVi: cls.titleVi,
        classTitleEn: cls.titleEn,
        studentCode: matchedMember.studentCode,
        studentName: matchedMember.fullName,
        checkedInAt: timestamp,
        method,
        noteVi,
        noteEn,
      },
      ...prev,
    ]);

    return {
      ok: true,
      studentName: matchedMember.fullName,
      studentCode: matchedMember.studentCode,
      activatedNow,
      messageVi: activatedNow
        ? `🎉 Đã kích hoạt ${matchedMember.activePassNameVi} (hạn ${newExpiry}) & điểm danh thành công!`
        : `✓ Điểm danh thành công · ${noteVi}`,
      messageEn: activatedNow
        ? `🎉 Activated ${matchedMember.activePassNameEn} (valid until ${newExpiry}) & checked in!`
        : `✓ Checked in · ${noteEn}`,
    };
  };

  const counterSaleAndCheckIn = (
    studentName: string,
    passType: "FIRST80" | "WALKIN",
    classId: string
  ) => {
    const cls = classes.find((c) => c.id === classId) || classes[0];
    const price = passType === "FIRST80" ? 80000 : 130000;
    const timestamp = `${new Date().toISOString().slice(0, 10)} ${new Date().toLocaleTimeString(
      "vi-VN",
      { hour: "2-digit", minute: "2-digit" }
    )}`;
    setAttendanceLogs((prev) => [
      {
        id: `att-${Date.now()}`,
        classId: cls.id,
        classTitleVi: cls.titleVi,
        classTitleEn: cls.titleEn,
        studentCode: "COUNTER",
        studentName,
        checkedInAt: timestamp,
        method: "counter_sale",
        noteVi: `Bán tại quầy ${passType === "FIRST80" ? "First-Time 80k" : "Walk-In 130k"} (${price.toLocaleString("vi-VN")}₫)`,
        noteEn: `Counter Sale ${passType === "FIRST80" ? "First-Time 80k" : "Walk-In 130k"}`,
      },
      ...prev,
    ]);
  };

  const addClassRecap = (recap: Omit<ClassRecap, "id" | "date">) => {
    setClassRecaps((prev) => [
      { ...recap, id: `recap-${Date.now()}`, date: new Date().toISOString().slice(0, 10) },
      ...prev,
    ]);
  };

  const submitStudentFeedback = (fb: Omit<StudentFeedback, "id" | "createdAt">) => {
    setStudentFeedbacks((prev) => [
      { ...fb, id: `fb-${Date.now()}`, createdAt: new Date().toISOString().slice(0, 10) },
      ...prev,
    ]);
  };

  const addTeacherEvaluation = (ev: Omit<SkillEvaluation, "id" | "date">) => {
    setEvaluations((prev) => [
      { ...ev, id: `eval-${Date.now()}`, date: new Date().toISOString().slice(0, 10) },
      ...prev,
    ]);
  };

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        darkMode,
        toggleDarkMode,
        activeTab,
        setActiveTab,
        t,
        currentUser,
        role,
        authModalOpen,
        setAuthModalOpen,
        authModalMode,
        setAuthModalMode,
        profileModalOpen,
        setProfileModalOpen,
        registerAccount,
        loginAccount,
        logoutAccount,
        members,
        classes,
        enrollments,
        bookClass,
        cancelBooking,
        packages,
        addPackage,
        togglePackageActive,
        promotions,
        addPromotion,
        userPasses,
        hasUsedFirstTime,
        requestFreeze,
        payments,
        submitPayment,
        approvePayment,
        studioSettings,
        updateStudioSettings: setStudioSettings,
        attendanceLogs,
        checkInByQr,
        counterSaleAndCheckIn,
        classRecaps,
        addClassRecap,
        studentFeedbacks,
        submitStudentFeedback,
        evaluations,
        addTeacherEvaluation,
        conciergeOpen,
        setConciergeOpen,
        selectedPackageIdForCheckout,
        setSelectedPackageIdForCheckout,
        requestPackageCheckout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
