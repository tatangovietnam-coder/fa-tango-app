"use client";

import React from "react";
import {
  BookOpen,
  Calendar,
  ClipboardCheck,
  HeartHandshake,
  LogIn,
  Moon,
  QrCode,
  ScanLine,
  Sparkles,
  Sun,
  TrendingUp,
  Users,
  Wallet,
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
    toggleLang,
    currentUser,
    role,
    darkMode,
    toggleDarkMode,
    activeTab,
    setActiveTab,
    setAuthModalMode,
    setAuthModalOpen,
    setProfileModalOpen,
    payments,
    t,
  } = useApp();

  const pendingPaymentsCount = payments.filter((p) => p.status === "pending").length;

  const studentTabs = [
    { id: "home", label: t.nav.home, icon: Sparkles },
    { id: "mypass", label: t.nav.mypass, icon: QrCode },
    { id: "classes", label: t.nav.classes, icon: Calendar },
    { id: "journey", label: t.nav.journey, icon: TrendingUp },
  ];

  const teacherTabs = [
    { id: "home", label: t.nav.home, icon: Sparkles },
    { id: "scan", label: t.nav.scan, icon: ScanLine },
    { id: "recap", label: t.nav.recap, icon: BookOpen },
    { id: "evaluate", label: t.nav.evaluate, icon: ClipboardCheck },
  ];

  const adminTabs = [
    { id: "home", label: t.nav.home, icon: Sparkles },
    { id: "dashboard", label: t.nav.dashboard, icon: Users },
    { id: "payments", label: t.nav.payments, icon: Wallet, badge: pendingPaymentsCount },
    { id: "care", label: t.nav.care, icon: HeartHandshake },
  ];

  const tabs =
    role === "teacher" ? teacherTabs : role === "admin" ? adminTabs : studentTabs;

  const roleBadgeColor = {
    student: "bg-tango-teal/15 text-tango-teal-dark dark:text-teal-300",
    teacher: "bg-tango-orange/15 text-tango-orange",
    admin: "bg-tango-rose/15 text-tango-rose",
  };

  return (
    <div className="relative mx-auto flex min-h-screen max-w-md flex-col bg-tango-ivory shadow-2xl dark:bg-tango-obsidian">
      {/* Brand Ribbon Accent */}
      <div className="tango-ribbon-bar h-1.5 w-full" />

      {/* Clean Mobile Header — NO public 3-role bar! */}
      <header className="sticky top-0 z-30 border-b border-tango-teal/15 bg-white/95 px-4 py-3 backdrop-blur-md dark:border-tango-teal/25 dark:bg-tango-surface/95">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => setActiveTab("home")}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="h-10 w-10 overflow-hidden rounded-xl border border-tango-teal/20 bg-white p-0.5 shadow-sm">
              <img
                src="/logo.jpg"
                alt="Wednesday Practilonga hosted by Ta.Tango"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h1 className="text-base font-extrabold leading-tight tracking-tight text-tango-teal-dark dark:text-white">
                {t.brandTitle}
              </h1>
              <p className="text-[10px] font-bold uppercase tracking-wider text-tango-rose">
                {t.brandSubtitle}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              onClick={toggleLang}
              className="rounded-full border border-tango-teal/30 bg-tango-teal/10 px-2 py-1 text-[11px] font-bold text-tango-teal-dark transition active:scale-95 dark:text-tango-amber"
            >
              {lang === "vi" ? "VI" : "EN"}
            </button>
            <button
              onClick={toggleDarkMode}
              aria-label="Toggle theme"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-tango-ink transition active:scale-95 dark:border-slate-700 dark:bg-tango-obsidian dark:text-tango-amber"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            {/* Guest Sign-In Button OR Authenticated User Profile Pill */}
            {!currentUser ? (
              <button
                onClick={() => {
                  setAuthModalMode("login");
                  setAuthModalOpen(true);
                }}
                className="flex items-center gap-1 rounded-full bg-tango-teal px-3 py-1.5 text-[11px] font-bold text-white shadow-sm transition active:scale-95"
              >
                <LogIn className="h-3.5 w-3.5" />
                {lang === "vi" ? "Đăng nhập" : "Sign In"}
              </button>
            ) : (
              <button
                onClick={() => setProfileModalOpen(true)}
                className="flex items-center gap-1.5 rounded-full border border-tango-teal/25 bg-tango-ivory py-1 pl-1 pr-2.5 transition active:scale-95 dark:bg-tango-obsidian"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-tango-pass text-[11px] font-extrabold text-white">
                  {currentUser.fullName.charAt(0).toUpperCase()}
                </span>
                <div className="text-left leading-none">
                  <p className="max-w-[72px] truncate text-[11px] font-bold text-tango-ink dark:text-white">
                    {currentUser.fullName.split(" ").slice(-1)[0]}
                  </p>
                  <span
                    className={`mt-0.5 inline-block rounded px-1 py-0.2 text-[9px] font-bold ${
                      roleBadgeColor[currentUser.role]
                    }`}
                  >
                    {t.roles[currentUser.role]}
                  </span>
                </div>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={`flex-1 px-4 pt-4 ${currentUser ? "pb-24" : "pb-10"}`}>
        {/* LANDING HOME = PACKAGES + PROMOS + INLINE AI ADVISOR (Always accessible) */}
        {activeTab === "home" && <PackagesPayment />}

        {/* AUTHENTICATED ROLE-BASED VIEWS */}
        {currentUser && role === "student" && activeTab === "mypass" && <StudentHome />}
        {currentUser && role === "student" && activeTab === "classes" && <ClassBooking />}
        {currentUser && role === "student" && activeTab === "journey" && <StudentJourney />}

        {currentUser && role === "teacher" && activeTab === "scan" && <TeacherScanner />}
        {currentUser && role === "teacher" && activeTab === "recap" && (
          <TeacherRecapEvaluate mode="recap" />
        )}
        {currentUser && role === "teacher" && activeTab === "evaluate" && (
          <TeacherRecapEvaluate mode="evaluate" />
        )}

        {currentUser && role === "admin" && activeTab === "dashboard" && (
          <AdminMemberTracker />
        )}
        {currentUser && role === "admin" && activeTab === "payments" && (
          <AdminPackagesPayments />
        )}
        {currentUser && role === "admin" && activeTab === "care" && <AdminCareRadar />}
      </main>

      {/* Modals & Drawers */}
      <AuthModal />
      <UserProfileModal />
      <AiConcierge />

      {/* Role-Specific Bottom Navigation Bar (ONLY shown after login!) */}
      {currentUser && (
        <nav className="fixed bottom-0 left-1/2 z-30 flex w-full max-w-md -translate-x-1/2 items-center justify-around border-t border-tango-teal/15 bg-white/95 px-2 py-2 backdrop-blur-md dark:border-slate-800 dark:bg-tango-surface/95">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const badge = "badge" in tab ? tab.badge : 0;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 transition ${
                  isActive
                    ? "text-tango-teal dark:text-tango-amber"
                    : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                }`}
              >
                <div className="relative">
                  <Icon className={`h-5 w-5 ${isActive ? "scale-110" : ""}`} />
                  {badge && badge > 0 ? (
                    <span className="absolute -right-2 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-tango-rose text-[9px] font-bold text-white">
                      {badge}
                    </span>
                  ) : null}
                </div>
                <span className="text-[11px] font-semibold">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
