"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  AttendanceRecord,
  ClassRecap,
  EnrollmentRecord,
  Language,
  PackagePlan,
  PaymentRecord,
  PromotionOffer,
  SkillEvaluation,
  StudentFeedback,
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

interface AppContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  toggleLang: () => void;
  role: UserRole;
  setRole: (r: UserRole) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  t: ReturnType<typeof getTranslation>;
  // Dynamic domain state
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
  submitPayment: (pkg: PackagePlan, finalAmount: number, transferCode: string, promoCode?: string) => void;
  approvePayment: (paymentId: string) => void;
  studioSettings: StudioSettings;
  updateStudioSettings: (settings: StudioSettings) => void;
  // Step 4: Attendance, Recaps, Feedback & Evaluations
  attendanceLogs: AttendanceRecord[];
  checkInByQr: (qrTokenOrCode: string, classId: string, method?: "qr" | "manual") => CheckInResult;
  counterSaleAndCheckIn: (studentName: string, passType: "FIRST80" | "WALKIN", classId: string) => void;
  classRecaps: ClassRecap[];
  addClassRecap: (recap: Omit<ClassRecap, "id" | "date">) => void;
  studentFeedbacks: StudentFeedback[];
  submitStudentFeedback: (fb: Omit<StudentFeedback, "id" | "createdAt">) => void;
  evaluations: SkillEvaluation[];
  addTeacherEvaluation: (ev: Omit<SkillEvaluation, "id" | "date">) => void;
  // AI Concierge & quick checkout jump
  conciergeOpen: boolean;
  setConciergeOpen: (open: boolean) => void;
  selectedPackageIdForCheckout: string | null;
  setSelectedPackageIdForCheckout: (id: string | null) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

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
    studentCode: "FT-0142",
    studentName: "David Trần",
    packageId: "pkg-3m-unlimited",
    packageNameVi: "Gói Không Giới Hạn 3 Tháng",
    packageNameEn: "Three-Month Pass (Unlimited)",
    amountVnd: 1150000,
    transferCode: "FATANGO FT0142 UNL3M",
    status: "pending",
    createdAt: "2026-12-16 10:40",
  },
];

const INITIAL_SETTINGS: StudioSettings = {
  studioName: "Fa TANGO — Wednesday Practilonga",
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
    teacherName: "Maestro Fa",
    summaryVi: "Tập trung vào bước đi trên trục vững và lắng nghe nhịp chậm của dàn nhạc Carlos Di Sarli.",
    summaryEn: "Focused on grounded walking axis and listening to Carlos Di Sarli's lyrical phrasing.",
    keyPointsVi: [
      "Giữ trọng tâm hơi đổ nhẹ về phía trước (về phía bạn nhảy)",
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
  const [role, setRoleState] = useState<UserRole>("student");
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<string>("home");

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
            studioName: settingsRow.studio_name,
            venueName: settingsRow.venue_name,
            venueAddress: settingsRow.venue_address,
            bankId: settingsRow.bank_id,
            bankAccountNo: settingsRow.bank_account_no,
            bankAccountName: settingsRow.bank_account_name,
          });
        }
      } catch {
        // Fallback smoothly to local seed data
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setRole = (nextRole: UserRole) => {
    setRoleState(nextRole);
    if (nextRole === "student") setActiveTab("home");
    if (nextRole === "teacher") setActiveTab("scan");
    if (nextRole === "admin") setActiveTab("dashboard");
  };

  const toggleLang = () => setLang((prev) => (prev === "vi" ? "en" : "vi"));
  const toggleDarkMode = () => setDarkMode((prev) => !prev);
  const t = getTranslation(lang);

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

  const submitPayment = (
    pkg: PackagePlan,
    finalAmount: number,
    transferCode: string,
    promoCode?: string
  ) => {
    const record: PaymentRecord = {
      id: `pay-${Date.now()}`,
      studentCode: DEMO_STUDENT.studentCode,
      studentName: DEMO_STUDENT.fullName,
      packageId: pkg.id,
      packageNameVi: pkg.nameVi,
      packageNameEn: pkg.nameEn,
      amountVnd: finalAmount,
      promoCode,
      transferCode,
      status: "pending",
      createdAt: new Date().toLocaleString("vi-VN"),
    };
    setPayments((prev) => [record, ...prev]);
    if (pkg.oneTimeOnly) setHasUsedFirstTime(true);
  };

  const approvePayment = (paymentId: string) => {
    const pay = payments.find((p) => p.id === paymentId);
    if (!pay || pay.status !== "pending") return;

    setPayments((prev) =>
      prev.map((p) => (p.id === paymentId ? { ...p, status: "approved" } : p))
    );

    const pkg = packages.find((p) => p.id === pay.packageId);
    if (pkg && pay.studentCode === DEMO_STUDENT.studentCode) {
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
      setUserPasses((prev) => [newPass, ...prev]);
    }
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

  // STEP 4: Smart QR Check-In (auto-activates pending passes on 1st scan!)
  const checkInByQr = (
    qrTokenOrCode: string,
    classId: string,
    method: "qr" | "manual" = "qr"
  ): CheckInResult => {
    const cls = classes.find((c) => c.id === classId) || classes[0];
    const token = qrTokenOrCode.trim().toUpperCase();

    // Demo case: Newcomer / expired guest who needs Counter Sale
    if (token === "GUEST-NEW" || token === "EXPIRED") {
      return {
        ok: false,
        studentName: token === "GUEST-NEW" ? "Alex Pham (Khách mới)" : "Hải Nam (Hết buổi)",
        studentCode: token === "GUEST-NEW" ? "NEW-GUEST" : "FT-0099",
        needsCounterSale: true,
        messageVi:
          token === "GUEST-NEW"
            ? "Khách mới chưa có gói! Chọn bán nhanh First-Time 80k hoặc Walk-In 130k bên dưới."
            : "Học viên đã hết buổi! Chọn bán vé lẻ hoặc nhắc gia hạn gói.",
        messageEn:
          token === "GUEST-NEW"
            ? "Newcomer with no active pass! Use Quick Counter Sale (80k First-Time / 130k Walk-In) below."
            : "0 credits remaining! Sell a Drop-in pass or renew below.",
      };
    }

    // Match Demo Student pass
    const activePass = userPasses.find(
      (p) =>
        (p.status === "active" || p.status === "pending_activation") &&
        (p.remainingCredits === null || p.remainingCredits > 0)
    );

    if (!activePass) {
      return {
        ok: false,
        studentName: DEMO_STUDENT.fullName,
        studentCode: DEMO_STUDENT.studentCode,
        needsCounterSale: true,
        messageVi: "Học viên đã hết buổi! Dùng Bán vé tại quầy bên dưới.",
        messageEn: "No active pass or 0 credits left! Use Counter Sale below.",
      };
    }

    const activatedNow = activePass.status === "pending_activation";
    const newStart = activatedNow ? new Date().toISOString().slice(0, 10) : activePass.startsAt;
    const newExpiry = activatedNow ? addDaysIso(activePass.durationDays) : activePass.expiresAt;
    const nextCredits =
      activePass.remainingCredits === null ? null : Math.max(0, activePass.remainingCredits - 1);

    setUserPasses((prev) =>
      prev.map((p) =>
        p.id === activePass.id
          ? {
              ...p,
              status: "active",
              startsAt: newStart,
              expiresAt: newExpiry,
              remainingCredits: nextCredits,
            }
          : p
      )
    );

    const noteVi =
      nextCredits === null
        ? `${activePass.nameVi} (Unlimited · Hạn ${newExpiry})`
        : `${activePass.nameVi} (Còn ${nextCredits} buổi)`;
    const noteEn =
      nextCredits === null
        ? `${activePass.nameEn} (Unlimited · Exp ${newExpiry})`
        : `${activePass.nameEn} (${nextCredits} left)`;

    setAttendanceLogs((prev) => [
      {
        id: `att-${Date.now()}`,
        classId: cls.id,
        classTitleVi: cls.titleVi,
        classTitleEn: cls.titleEn,
        studentCode: DEMO_STUDENT.studentCode,
        studentName: DEMO_STUDENT.fullName,
        checkedInAt: new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        method,
        noteVi,
        noteEn,
      },
      ...prev,
    ]);

    return {
      ok: true,
      studentName: DEMO_STUDENT.fullName,
      studentCode: DEMO_STUDENT.studentCode,
      activatedNow,
      messageVi: activatedNow
        ? `🎉 Đã kích hoạt ${activePass.nameVi} (hạn đến ${newExpiry}) & điểm danh thành công!`
        : `✓ Điểm danh thành công · ${noteVi}`,
      messageEn: activatedNow
        ? `🎉 Activated ${activePass.nameEn} (valid until ${newExpiry}) & checked in!`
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
    setAttendanceLogs((prev) => [
      {
        id: `att-${Date.now()}`,
        classId: cls.id,
        classTitleVi: cls.titleVi,
        classTitleEn: cls.titleEn,
        studentCode: "COUNTER",
        studentName,
        checkedInAt: new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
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
        role,
        setRole,
        darkMode,
        toggleDarkMode,
        activeTab,
        setActiveTab,
        t,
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
