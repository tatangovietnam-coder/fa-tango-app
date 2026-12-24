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
import { SEED_PACKAGES } from "@/lib/seedData";
import { getTranslation } from "@/lib/i18n";
import { camel, zone } from "@/lib/display";
import type {
  Language,
  Campaign,
  Adjustment,
  ChangeKind,
  MemberRecord,
  StudentProfile,
  StudioSettings,
  PackagePlan,
  PaymentRecord,
  UserPassRecord,
  AttendanceRecord,
  TangoClass,
  ClassRecap,
  SkillEvaluation,
  StudentFeedback,
  EnrollmentRecord,
} from "@/lib/types";

type Studio = {
  banners: Campaign[];
  adjustments: Adjustment[];
  staff: Pick<
    StudentProfile,
    "id" | "fullName" | "studentCode" | "email" | "role"
  >[];
  currentUser: StudentProfile | null;
  members: MemberRecord[];
  passes: UserPassRecord[];
  pairs: import("@/lib/types").PairTicket[];
  payments: PaymentRecord[];
  attendanceLogs: AttendanceRecord[];
  classes: TangoClass[];
  enrollments: EnrollmentRecord[];
  evaluations: SkillEvaluation[];
  classRecaps: ClassRecap[];
  studentFeedbacks: StudentFeedback[];
  packages: PackagePlan[];
  studioSettings: StudioSettings;
};
const initial: Studio = {
  staff: [],
  banners: [],
  adjustments: [],
  currentUser: null,
  members: [],
  passes: [],
  pairs: [],
  payments: [],
  attendanceLogs: [],
  classes: [],
  enrollments: [],
  evaluations: [],
  classRecaps: [],
  studentFeedbacks: [],
  packages: SEED_PACKAGES,
  studioSettings: {
    studioName: "Ta.Tango — Wednesday Practilonga",
    venueName: "CECI Dance Studio",
    venueAddress: "CECI",
    bankId: "",
    bankAccountNo: "",
    bankAccountName: "",
  },
};
const messages: Record<string, string[]> = {
  FORBIDDEN: ["Bạn chưa có quyền thực hiện thao tác này.", "Access denied."],
  STALE_ROLE: [
    "Quyền đã thay đổi. Hãy tải lại danh sách.",
    "Role changed. Refresh the list.",
  ],
  QR_WINDOW: [
    "Chỉ mở mã lớp từ 30 phút trước giờ học đến hết buổi.",
    "Codes are available from 30 minutes before class until it ends.",
  ],
  EXPIRED_QR: [
    "Mã đã hết hạn hoặc không hợp lệ. Hãy quét lại mã tại lớp.",
    "Invalid or expired code. Scan again.",
  ],
  STALE_TOTAL: [
    "Số tiền đã thay đổi. Hãy tải lại và đối chiếu lại sao kê.",
    "The amount changed. Refresh and recheck the statement.",
  ],
  BAD_PARTNER: [
    "Không tìm được một tài khoản duy nhất. Hãy dùng mã TT của bạn nhảy.",
    "No unique match. Use your partner’s TT code.",
  ],
  BAD_GUEST: [
    "Kiểm tra tên khách và số điện thoại (nếu có).",
    "Check your guest’s name and optional phone.",
  ],
  BAD_CLAIM: [
    "Mã không hợp lệ, đang chờ duyệt hoặc đã sử dụng.",
    "This code is invalid, pending or already used.",
  ],
  PAIR_CONFLICT: [
    "Kiểm tra đơn chờ, vé đôi và lịch sử điểm danh của cả hai người.",
    "Check both attendees’ pending orders, tickets and visits.",
  ],
  INVALID_CHANGE: [
    "Dữ liệu đã đổi hoặc điều chỉnh không hợp lệ. Hãy tải lại và kiểm tra.",
    "Refresh and check the adjustment.",
  ],
  FIRST_ONLY: [
    "Vé lần đầu chỉ dành cho học viên mới.",
    "This pass is for new members only.",
  ],
  OPEN_ORDER: [
    "Bạn còn đơn chờ thanh toán. Hãy mở đơn trong Điểm danh hoặc liên hệ phòng tập.",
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
  const previousRole = useRef(role);
  useEffect(() => {
    if (previousRole.current && role && previousRole.current !== role) {
      setTab("home");
      setProfileModalOpen(false);
    }
    previousRole.current = role;
  }, [role]);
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
      const [p, s, ads] = await Promise.all([
        db
          .from("packages")
          .select("*")
          .eq("is_active", true)
          .order("sort_order"),
        db.from("studio_settings").select("*").eq("id", 1).maybeSingle(),
        db.rpc("tt_ads"),
      ]);
      if (ticket !== generation.current || account.current) return;
      setStudio({
        ...initial,
        banners: ads.data ?? [],
        packages: camel(p.data ?? initial.packages) as PackagePlan[],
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
    next.attendanceLogs.sort(
      (a, b) => Date.parse(b.checkedInAt) - Date.parse(a.checkedInAt),
    );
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
      identity && (pending || studio.currentUser?.role !== "student")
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
    identifier: string,
    password: string,
    signup?: Signup,
  ) => {
    if (!db) return "Supabase chưa được cấu hình.";
    const raw = identifier.trim().toLowerCase();
    const email = raw.includes("@")
      ? raw
      : raw.replace(/\D/g, "") + "@phone.tatango.vn";
    const creds = { email, password };
    if (signup) {
      const { data, error } = await db.functions.invoke("ta-register", {
        body: { ...creds, ...signup },
      });
      if (error || data?.code !== "created") {
        const status = error?.context?.status;
        if (status === 409)
          return vi
            ? "Số điện thoại đã có tài khoản. Hãy chọn Đăng nhập."
            : "Phone already registered. Please sign in.";
        if (status === 429)
          return vi
            ? "Quá nhiều yêu cầu. Hãy thử lại sau 10 phút."
            : "Too many attempts. Try again in 10 minutes.";
        if (status === 422)
          return vi
            ? "Mật khẩu cần ít nhất 8 ký tự và tối đa 72 byte."
            : "Use at least 8 characters and up to 72 bytes.";
        if (status === 400)
          return vi
            ? "Kiểm tra họ tên, số điện thoại và ngày sinh."
            : "Check name, phone and birthday.";
        return vi
          ? "Chưa thể tạo tài khoản. Hãy kiểm tra kết nối rồi thử lại."
          : "Registration unavailable. Check your connection and retry.";
      }
    }
    const { data, error } = await db.auth.signInWithPassword(creds);
    if (error || !data.session) {
      if (signup) {
        setAuthModalMode("login");
        return vi
          ? "Đã tạo tài khoản. Vui lòng đăng nhập để tiếp tục."
          : "Account created. Please sign in.";
      }
      if (error?.status === 429)
        return vi
          ? "Quá nhiều yêu cầu. Hãy đợi vài phút rồi thử lại."
          : "Too many requests. Try again later.";
      if (error?.code === "email_not_confirmed")
        return vi
          ? "Tài khoản cũ chưa kích hoạt. Vui lòng liên hệ Ta.Tango."
          : "Contact Ta.Tango to activate this existing account.";
      return vi
        ? "Chưa đăng nhập được. Hãy kiểm tra số điện thoại và mật khẩu."
        : "Please check your phone number and password.";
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
    saveCampaign: (item: Partial<Campaign> & { picture?: string | null }) =>
      run("tt_save_ad", { item }),
    manualOffer: (
      request_id: string,
      action_name: ChangeKind,
      target_id: string,
      quantity: number,
      note: string,
      expected: string,
    ) =>
      run("tt_adjust", {
        request_id,
        action_name,
        target_id,
        quantity,
        note,
        expected,
      }),
    orderGuest: (
      guest_name: string,
      guest_phone: string,
      session_id: string,
      side: string,
    ) => run("tt_guest_order", { guest_name, guest_phone, session_id, side }),
    checkPair: async (
      ticket: string,
      session_id: string,
      buyer_present: boolean,
      partner_present: boolean,
    ) =>
      Number(
        await run("tt_pair_checkin", {
          ticket,
          session_id,
          buyer_present,
          partner_present,
        }),
      ),
    reportGuest: (ticket: string) => run("tt_guest_request", { ticket }),
    claimGuest: (code: string) => run("tt_claim_guest", { code }),
    linkGuest: (ticket: string, member: string, accept: boolean) =>
      run("tt_link_guest", { ticket, member, accept }),
    orderCouple: (partner: string, session_id: string, side: string) =>
      run("tt_pair_order", { partner, session_id, side }),
    submitPayment: (plan: string, voucher: string) =>
      run("tt_order", { plan, voucher }),
    review: (
      order_id: string,
      accept: boolean,
      reference: string,
      expected: number,
    ) => run("tt_review_amount", { order_id, accept, reference, expected }),
    sheetConnect: (enabled: boolean) => run("tt_sheet_connect", { enabled }),
    setStaffRole: (member_id: string, expected: string, desired: string) =>
      run("tt_staff", { member_id, expected, desired }),
    classCode: (session_id: string) => run("tt_class_code", { session_id }),
    checkInByQr: (token: string, session_id: string, via: string) =>
      run("tt_checkin", { token, session_id, via }),
    bookClass: (classId: string, danceRole: string, partnerName?: string) =>
      update("book", { classId, danceRole, partnerName }),
    cancelBooking: (classId: string) => update("cancel", { classId }),
    requestFreeze: (id: string) => update("freeze", { id }),
    savePackage: (p: Partial<PackagePlan>) => update("package", p),
    togglePackageActive: (id: string) => update("toggle", { id }),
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
