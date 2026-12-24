"use client";
import StudioLogo from "./StudioLogo";
import {
  BookOpen,
  Calendar,
  HeartHandshake,
  Moon,
  QrCode,
  ScanLine,
  Sparkles,
  Sun,
  Users,
  Wallet,
  House,
  UserRound,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import PackagesPayment from "./PackagesPayment";
import StudentHome from "./StudentHome";
import ClassBooking from "./ClassBooking";
import StudentJourney from "./StudentJourney";
import TeacherScanner from "./TeacherScanner";
import TeacherRecapEvaluate from "./TeacherRecapEvaluate";
import AdminMemberTracker from "./AdminMemberTracker";
import AdminPackagesPayments from "./AdminPackagesPayments";
import AdminCareRadar from "./AdminCareRadar";
import AiConcierge from "./AiConcierge";
import AuthModal from "./AuthModal";
import UserProfileModal from "./UserProfileModal";

export default function MobileShell() {
  const {
    lang,
    vi,
    t,
    currentUser: user,
    role,
    activeTab: tab,
    setActiveTab: go,
    toggleLang,
    toggleDarkMode,
    darkMode,
    setAuthModalMode,
    setAuthModalOpen,
    authModalOpen,
    profileModalOpen,
    setProfileModalOpen,
    conciergeOpen,
    setConciergeOpen,
    payments,
    identity,
    issue,
    setIssue,
    logoutAccount,
    refresh,
  } = useApp();
  const pending = payments.filter((p) => p.status === "pending").length;
  const tabs = [
    { id: "home", label: vi ? "Trang chủ" : "Home", icon: House },
    ...(role === "admin"
      ? [
          { id: "dashboard", label: vi ? "Học viên" : "Members", icon: Users },
          { id: "payments", label: t.nav.payments, icon: Wallet },
          { id: "care", label: t.nav.care, icon: HeartHandshake },
          { id: "scan", label: t.nav.scan, icon: ScanLine },
        ]
      : role === "reception"
        ? [{ id: "scan", label: t.nav.scan, icon: ScanLine }]
        : role === "teacher"
          ? [
              { id: "scan", label: t.nav.scan, icon: ScanLine },
              { id: "recap", label: t.nav.recap, icon: BookOpen },
            ]
          : [
              { id: "mypass", label: t.nav.mypass, icon: QrCode },
              { id: "classes", label: t.nav.classes, icon: Calendar },
            ]),
  ];
  function jump(id: string) {
    go("home");
    requestAnimationFrame(() =>
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }),
    );
  }
  return (
    <>
      <header className="mast">
        <div className="wrap flex h-full items-center justify-between gap-2">
          <button
            className="brand"
            aria-label="Ta.Tango"
            onClick={() => go("home")}
          >
            <StudioLogo />
            <span className="sr-only">Ta.Tango</span>
          </button>
          <nav className="hidden items-center gap-9 text-sm font-semibold md:flex">
            <button onClick={() => jump("plans")}>
              {vi ? "Gói tập" : "Passes"}
            </button>
            <button onClick={() => jump("offers")}>
              {vi ? "Đối tác" : "Partners"}
            </button>
            <button onClick={() => jump("practice")}>
              {vi ? "Luyện tập" : "Practice"}
            </button>
            <button
              className="flex items-center gap-1.5"
              onClick={() => setConciergeOpen(true)}
            >
              <Sparkles size={16} className="accent" />
              {vi ? "Gói nào của bạn?" : "Find your pass"}
            </button>
          </nav>
          <div className="flex items-center gap-1 sm:gap-3">
            <button
              className="icon text-xs font-bold"
              onClick={toggleLang}
              aria-label="VI / EN"
            >
              {lang.toUpperCase()}
            </button>
            <button
              className="icon"
              aria-label="Sáng / tối"
              onClick={toggleDarkMode}
            >
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {user ? (
              <button
                onClick={() => setProfileModalOpen(true)}
                className="flex items-center gap-2 text-left text-sm font-semibold"
              >
                <span className="avatar">{user.fullName.slice(0, 1)}</span>
                <span className="max-w-24 truncate">
                  {user.fullName.split(" ").pop()}
                  <small className="accent block">{t.roles[user.role]}</small>
                </span>
              </button>
            ) : (
              <button
                className="primary login"
                disabled={!!identity}
                onClick={() => {
                  setAuthModalMode("login");
                  setAuthModalOpen(true);
                }}
              >
                <UserRound size={16} />
                {identity ? "…" : vi ? "Đăng nhập" : "Sign in"}
              </button>
            )}
          </div>
        </div>
      </header>
      {issue && (
        <div
          role="alert"
          className="offerline sticky top-0 z-40 flex flex-wrap items-center justify-center gap-3"
        >
          {issue}
          <button className="underline" onClick={refresh}>
            {vi ? "Thử lại" : "Retry"}
          </button>
          {identity && !user ? (
            <button onClick={logoutAccount}>
              {vi ? "Đăng xuất" : "Sign out"}
            </button>
          ) : (
            <button onClick={() => setIssue("")}>
              <X size={16} />
            </button>
          )}
        </div>
      )}
      <main
        className={
          tab === "home" ? "wrap pb-28" : "mx-auto max-w-2xl px-4 pb-28 pt-7"
        }
      >
        {tab === "home" && <PackagesPayment />}
        {user && role === "student" && (
          <>
            {tab === "mypass" && <StudentHome />}
            {tab === "classes" && <ClassBooking />}
            {tab === "journey" && <StudentJourney />}
          </>
        )}
        {user && role === "reception" && tab === "scan" && <TeacherScanner />}
        {user && (role === "teacher" || role === "admin") && (
          <>
            {tab === "scan" && <TeacherScanner />}
            {(tab === "recap" || tab === "evaluate") && (
              <TeacherRecapEvaluate key={tab} mode={tab} />
            )}
          </>
        )}
        {user && role === "admin" && (
          <>
            {tab === "dashboard" && <AdminMemberTracker />}
            {tab === "payments" && <AdminPackagesPayments />}
            {tab === "care" && <AdminCareRadar />}
          </>
        )}
      </main>
      {user && (
        <nav className="dock">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={
                (tab === id ? "accent " : "") +
                (id === "mypass" || id === "scan" ? "checkTab" : "")
              }
              aria-current={tab === id ? "page" : undefined}
              onClick={() => go(id)}
            >
              <Icon size={20} />
              {label}
              {id === "payments" && pending > 0 ? " (" + pending + ")" : ""}
            </button>
          ))}
        </nav>
      )}
      {authModalOpen && <AuthModal />}
      {profileModalOpen && <UserProfileModal />}
      {conciergeOpen && <AiConcierge />}
    </>
  );
}
