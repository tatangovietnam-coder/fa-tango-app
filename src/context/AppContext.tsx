"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import { supabase as db } from "@/lib/supabase";
import { SEED_PACKAGES, SEED_PROMOTIONS } from "@/lib/seedData";
import { getTranslation } from "@/lib/i18n";
import { camel, day, zone } from "@/lib/display";
import type {
  Language,
  MemberRecord,
  StudentProfile,
  StudioSettings,
  PackagePlan,
  PaymentRecord,
  PromotionOffer,
  UserPassRecord,
  AttendanceRecord,
  TangoClass,
  ClassRecap,
  SkillEvaluation,
  StudentFeedback,
  EnrollmentRecord,
} from "@/lib/types";

type Studio = {
  currentUser: StudentProfile | null;
  members: MemberRecord[];
  passes: UserPassRecord[];
  payments: PaymentRecord[];
  attendanceLogs: AttendanceRecord[];
  classes: TangoClass[];
  enrollments: EnrollmentRecord[];
  evaluations: SkillEvaluation[];
  classRecaps: ClassRecap[];
  studentFeedbacks: StudentFeedback[];
  packages: PackagePlan[];
  promotions: PromotionOffer[];
  studioSettings: StudioSettings;
};
const initial: Studio = {
  currentUser: null,
  members: [],
  passes: [],
  payments: [],
  attendanceLogs: [],
  classes: [],
  enrollments: [],
  evaluations: [],
  classRecaps: [],
  studentFeedbacks: [],
  packages: SEED_PACKAGES,
  promotions: SEED_PROMOTIONS,
  studioSettings: {
    studioName: "Ta.Tango",
    venueName: "CECI Dance Studio",
    venueAddress: "CECI",
    bankId: "",
    bankAccountNo: "",
    bankAccountName: "",
  },
};
const messages: Record<string, string[]> = {
  FIRST_ONLY: [
    "Vé lần đầu chỉ dành cho học viên mới.",
    "This pass is for new members only.",
  ],
  OPEN_ORDER: [
    "Bạn còn đơn chờ thanh toán. Hãy mở đơn trong Thẻ QR hoặc liên hệ phòng tập.",
    "Please check your existing order in My QR.",
  ],
  BAD_PROMO: [
    "Mã không áp dụng cho gói hoặc tài khoản này.",
    "Offer unavailable for this pass or account.",
  ],
  UNKNOWN_STUDENT: [
    "Không tìm thấy học viên. Kiểm tra lại mã.",
    "Unknown student code.",
  ],
  DUPLICATE_SCAN: [
    "Học viên đã điểm danh buổi này.",
    "Already checked in for this class.",
  ],
  WRONG_SESSION: [
    "Vui lòng chọn đúng lớp hôm nay.",
    "Choose a class scheduled for today.",
  ],
  NO_PASS: [
    "Không có gói hợp lệ cho buổi này.",
    "No eligible pass for this session.",
  ],
  INVALID_PAYMENT: [
    "Kiểm tra mã giao dịch và trạng thái đơn.",
    "Check bank reference and order status.",
  ],
  "23505": ["Mã này đã được sử dụng.", "This reference is already in use."],
  PGRST202: [
    "Chưa kết nối được hệ thống quản lý gói. Vui lòng liên hệ Ta.Tango.",
    "Pass management is unavailable. Please contact Ta.Tango.",
  ],
};
type Signup = { fullName: string; phone: string; birthday: string };
const checkoutKey = "tatango.checkout";
function useStudio() {
  const [lang, setLang] = useState<Language>("vi"),
    vi = lang === "vi";
  const [darkMode, setDark] = useState(false),
    [activeTab, setTab] = useState("home");
  const [authModalOpen, showAuth] = useState(false),
    [authModalMode, setAuthModalMode] = useState<"register" | "login">("login");
  const [profileModalOpen, setProfileModalOpen] = useState(false),
    [conciergeOpen, setConciergeOpen] = useState(false);
  const [selectedPackageIdForCheckout, setSelectedPackageIdForCheckout] =
    useState<string | null>(null);
  const [studio, setStudio] = useState(initial),
    [issue, setIssue] = useState(""),
    [identity, setIdentity] = useState<User | null>(null);
  const generation = useRef(0),
    account = useRef<string | null>(null);
  const { currentUser, packages, passes, payments } = studio;
  const role = currentUser?.role;
  const setActiveTab = (s: string) => {
    setTab(s);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    document.documentElement.lang = lang;
  }, [lang, darkMode]);
  useEffect(() => {
    if (!db) return;
    const sub = db.auth.onAuthStateChange((event, session) => {
      const next = session?.user ?? null;
      if (account.current !== (next?.id ?? null)) {
        generation.current++;
        account.current = next?.id ?? null;
        setIdentity(next);
        setStudio(initial);
        setTab("home");
        setProfileModalOpen(false);
        setConciergeOpen(false);
        setSelectedPackageIdForCheckout(null);
        setIssue("");
      }
      if (event === "SIGNED_OUT") sessionStorage.removeItem(checkoutKey);
    }).data.subscription;
    return () => sub.unsubscribe();
  }, []);
  const refresh = useCallback(async () => {
    if (!db) return;
    const ticket = ++generation.current;
    if (!identity) {
      const [p, v, s] = await Promise.all([
        db
          .from("packages")
          .select("*")
          .eq("is_active", true)
          .order("sort_order"),
        db.from("promotions").select("*").eq("is_active", true),
        db.from("studio_settings").select("*").eq("id", 1).maybeSingle(),
      ]);
      if (ticket !== generation.current || account.current) return;
      setStudio({
        ...initial,
        packages: camel(p.data ?? initial.packages) as PackagePlan[],
        promotions: camel(v.data ?? initial.promotions) as PromotionOffer[],
        studioSettings: camel(
          s.data ?? initial.studioSettings,
        ) as StudioSettings,
      });
      return;
    }
    const { data, error } = await db.rpc("tt_state");
    if (ticket !== generation.current || account.current !== identity.id)
      return;
    if (error || !data) {
      setIssue(
        (messages[error?.code ?? ""] ?? [
          "Không thể tải hồ sơ. Hãy thử lại.",
          "Could not load your profile. Retry.",
        ])[vi ? 0 : 1],
      );
      return;
    }
    const next = camel(data) as Studio;
    if (next.currentUser?.id !== identity.id) return;
    for (const k of Object.keys(initial) as (keyof Studio)[])
      if (next[k] == null)
        Object.assign(next, {
          [k]: initial[k] instanceof Array ? [] : initial[k],
        });
    for (const c of next.classes) {
      const date = new Date(c.startTime),
        time = (d: Date) =>
          d.toLocaleTimeString("vi-VN", {
            timeZone: zone,
            hour: "2-digit",
            minute: "2-digit",
          });
      const label = (l: string) =>
        date.toLocaleDateString(l, {
          timeZone: zone,
          weekday: "short",
          day: "2-digit",
          month: "2-digit",
        });
      c.dayLabelVi = label("vi-VN");
      c.dayLabelEn = label("en-GB");
      c.timeRange = time(date) + " – " + time(new Date(c.endTime));
    }
    setStudio(next);
    setIssue("");
    showAuth(false);
    const code = sessionStorage.getItem(checkoutKey);
    if (code) {
      sessionStorage.removeItem(checkoutKey);
      const selected = next.packages.find((p) => p.code === code && p.isActive);
      if (next.currentUser?.role === "student" && selected)
        setSelectedPackageIdForCheckout(selected.id);
    }
  }, [identity, vi]);
  const pending = payments.some((p) => p.status === "pending");
  useEffect(() => {
    void refresh();
    const focus = () => {
      if (!document.hidden) void refresh();
    };
    window.addEventListener("focus", focus);
    const timer = window.setInterval(
      focus,
      identity && (pending || studio.currentUser?.role === "admin")
        ? 8000
        : 45000,
    );
    return () => {
      generation.current++;
      clearInterval(timer);
      window.removeEventListener("focus", focus);
    };
  }, [refresh, pending, identity, studio.currentUser?.role]);
  const authenticate = async (
    email: string,
    password: string,
    signup?: Signup,
  ) => {
    if (!db) return "Supabase chưa được cấu hình.";
    const creds = { email: email.trim().toLowerCase(), password };
    const { data, error } = signup
      ? await db.auth.signUp({
          ...creds,
          options: {
            emailRedirectTo: location.origin,
            data: {
              full_name: signup.fullName.trim(),
              phone: signup.phone.replace(/[\s.-]/g, ""),
              birthday: signup.birthday,
            },
          },
        })
      : await db.auth.signInWithPassword(creds);
    if (error) {
      if (
        error.code === "over_email_send_rate_limit" ||
        /email rate limit exceeded/i.test(error.message)
      ) {
        return vi
          ? "Ta.Tango đã chạm giới hạn gửi email xác nhận. Vui lòng chờ khoảng 1 giờ rồi thử đăng ký lại một lần. Nếu vẫn lỗi, hãy liên hệ Ta.Tango."
          : "Ta.Tango has reached its confirmation email limit. Please wait about an hour before trying once more. Contact Ta.Tango if this continues.";
      }
      if (error.status === 429 || error.code === "over_request_rate_limit")
        return vi
          ? "Có quá nhiều yêu cầu. Hãy chờ vài phút rồi thử lại."
          : "Too many requests. Wait a few minutes and try again.";
      if (error.code === "email_not_confirmed")
        return vi
          ? "Hãy mở email xác nhận của Ta.Tango và bấm vào liên kết trước khi đăng nhập. Kiểm tra cả mục Thư rác."
          : "Confirm your email before signing in. Check your spam folder as well.";
      if (
        error.code === "email_address_not_authorized" ||
        error.code === "email_address_not_allowed"
      )
        return vi
          ? "Hệ thống chưa thể gửi thư xác nhận tới địa chỉ này. Hãy liên hệ Ta.Tango để kiểm tra dịch vụ gửi email."
          : "Confirmation email is unavailable for this address. Contact Ta.Tango.";
      if (error.code === "weak_password")
        return vi
          ? "Hãy chọn mật khẩu dài hơn, khó đoán và chưa dùng ở nơi khác."
          : "Choose a longer, unique password that is hard to guess.";
      if (
        error.code === "email_address_invalid" ||
        error.code === "email_address_not_validated"
      )
        return vi
          ? "Vui lòng kiểm tra lại địa chỉ email."
          : "Please check the email address.";
      if (error.code === "user_already_exists" || error.code === "email_exists")
        return vi
          ? "Email đã đăng ký. Vui lòng đăng nhập."
          : "Email already registered. Please sign in.";
      if (!signup && error.code === "invalid_credentials")
        return vi
          ? "Email hoặc mật khẩu chưa đúng."
          : "Incorrect email or password.";
      const reason = error.code || error.status;
      const message = vi
        ? "Chưa thể hoàn tất yêu cầu. Vui lòng thử lại sau hoặc liên hệ Ta.Tango."
        : "Unable to finish this request. Try later or contact Ta.Tango.";
      return reason ? message + " (" + reason + ")" : message;
    }
    if (!data.session) {
      setAuthModalMode("login");
      return vi
        ? "Kiểm tra email để xác nhận tài khoản, sau đó đăng nhập."
        : "Check your email to confirm, then sign in.";
    }
    showAuth(false);
    return "";
  };
  const setAuthModalOpen = (open: boolean) => {
    if (!open) sessionStorage.removeItem(checkoutKey);
    showAuth(open);
  };
  const logoutAccount = async () => {
    if (!db) return;
    const { error } = await db.auth.signOut({ scope: "local" });
    if (error) setIssue(vi ? "Đăng xuất chưa thành công." : "Sign out failed.");
  };
  const requestPackageCheckout = (id: string) => {
    setConciergeOpen(false);
    if (!currentUser) {
      sessionStorage.setItem(
        checkoutKey,
        packages.find((p) => p.id === id)?.code ?? "",
      );
      setAuthModalMode("register");
      showAuth(true);
      return;
    }
    if (role === "student") {
      setSelectedPackageIdForCheckout(id);
      setTab("home");
    }
  };
  const run = async (fn: string, args: Record<string, unknown>) => {
    if (!db || !currentUser) throw Error("Đăng nhập để tiếp tục.");
    const { data, error } = await db.rpc(fn, args);
    if (error)
      throw Error(
        (messages[error.message] ??
          messages[error.code] ?? [
            "Không thể lưu. Kiểm tra dữ liệu và thử lại.",
            "Unable to save. Check details and retry.",
          ])[vi ? 0 : 1],
      );
    await refresh();
    return data as string;
  };
  async function update(action: string, item: unknown) {
    try {
      await run("tt_update", { action, item });
      return true;
    } catch (e) {
      setIssue((e as Error).message);
      return false;
    }
  }
  const userPasses = passes.filter((p) => p.userId === currentUser?.id);
  return {
    ...studio,
    lang,
    vi,
    t: getTranslation(lang),
    role,
    activeTab,
    setActiveTab,
    darkMode,
    toggleDarkMode: () => setDark(!darkMode),
    toggleLang: () => setLang(vi ? "en" : "vi"),
    promotions: studio.promotions.filter(
      (v) => v.isActive && v.validUntil >= day(),
    ),
    identity,
    issue,
    setIssue,
    refresh,
    authenticate,
    logoutAccount,
    profileModalOpen,
    setProfileModalOpen,
    authModalOpen,
    setAuthModalOpen,
    authModalMode,
    setAuthModalMode,
    conciergeOpen,
    setConciergeOpen,
    selectedPackageIdForCheckout,
    setSelectedPackageIdForCheckout,
    requestPackageCheckout,
    userPasses,
    hasUsedFirstTime: userPasses.length > 0 || studio.attendanceLogs.length > 0,
    submitPayment: (plan: string, voucher: string) =>
      run("tt_order", { plan, voucher }),
    review: (order_id: string, accept: boolean, reference: string) =>
      run("tt_review", { order_id, accept, reference }),
    checkInByQr: (token: string, session_id: string, via: string) =>
      run("tt_checkin", { token, session_id, via }),
    bookClass: (classId: string, danceRole: string, partnerName?: string) =>
      update("book", { classId, danceRole, partnerName }),
    cancelBooking: (classId: string) => update("cancel", { classId }),
    requestFreeze: (id: string) => update("freeze", { id }),
    addPackage: (p: Omit<PackagePlan, "id" | "sortOrder">) =>
      update("package", p),
    togglePackageActive: (id: string) => update("toggle", { id }),
    addPromotion: (p: Omit<PromotionOffer, "id">) => update("promo", p),
    updateStudioSettings: (s: StudioSettings) => update("settings", s),
    addTeacherEvaluation: (
      s: Omit<SkillEvaluation, "id" | "date"> & { userId: string },
    ) => update("evaluate", s),
    addClassRecap: (s: Omit<ClassRecap, "id" | "date">) => update("recap", s),
    submitStudentFeedback: (s: Omit<StudentFeedback, "id" | "createdAt">) =>
      update("feedback", s),
  };
}
const Context = createContext<ReturnType<typeof useStudio> | null>(null);
export function AppProvider({ children }: { children: ReactNode }) {
  const value = useStudio();
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useApp() {
  const value = useContext(Context);
  if (!value) throw Error("Missing AppProvider");
  return value;
}
