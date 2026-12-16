"use client";

import React from "react";
import {
  BookOpen,
  Calendar,
  ClipboardCheck,
  CreditCard,
  HeartHandshake,
  Home,
  LayoutDashboard,
  MessageCircleHeart,
  Moon,
  ScanLine,
  Sun,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { UserRole } from "@/lib/types";
import StudentHome from "./StudentHome";
import ClassBooking from "./ClassBooking";
import PackagesPayment from "./PackagesPayment";
import StudentJourney from "./StudentJourney";
import TeacherScanner from "./TeacherScanner";
import TeacherRecapEvaluate from "./TeacherRecapEvaluate";
import AdminPackagesPayments from "./AdminPackagesPayments";
import AdminCareRadar from "./AdminCareRadar";
import AiConcierge from "./AiConcierge";

export default function MobileShell() {
  const {
    lang,
    toggleLang,
    role,
    setRole,
    darkMode,
    toggleDarkMode,
    activeTab,
    setActiveTab,
    setConciergeOpen,
    payments,
    t,
  } = useApp();

  const pendingPaymentsCount = payments.filter((p) => p.status === "pending").length;

  const studentTabs = [
    { id: "home", label: t.nav.home, icon: Home },
    { id: "classes", label: t.nav.classes, icon: Calendar },
    { id: "packages", label: t.nav.packages, icon: CreditCard },
    { id: "journey", label: t.nav.journey, icon: TrendingUp },
  ];

  const teacherTabs = [
    { id: "scan", label: t.nav.scan, icon: ScanLine },
    { id: "recap", label: t.nav.recap, icon: BookOpen },
    { id: "evaluate", label: t.nav.evaluate, icon: ClipboardCheck },
  ];

  const adminTabs = [
    { id: "dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
    { id: "payments", label: t.nav.payments, icon: Wallet, badge: pendingPaymentsCount },
    { id: "care", label: t.nav.care, icon: HeartHandshake },
  ];

  const tabs =
    role === "student"
      ? studentTabs
      : role === "teacher"
      ? teacherTabs
      : adminTabs;

  return (
    <div className="relative mx-auto flex min-h-screen max-w-md flex-col bg-tango-ivory shadow-2xl dark:bg-tango-obsidian">
      {/* Brand Ribbon Accent */}
      <div className="tango-ribbon-bar h-1.5 w-full" />

      {/* Sticky Mobile Header */}
      <header className="sticky top-0 z-30 border-b border-tango-teal/15 bg-white/95 px-4 py-3 backdrop-blur-md dark:border-tango-teal/25 dark:bg-tango-surface/95">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-11 w-11 overflow-hidden rounded-xl border border-tango-teal/20 bg-white p-0.5 shadow-sm">
              <img
                src="/logo.jpg"
                alt="Wednesday Practilonga hosted by Fa TANGO"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h1 className="text-base font-extrabold leading-tight tracking-tight text-tango-teal-dark dark:text-white">
                {t.brandTitle}
              </h1>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-tango-rose">
                {t.brandSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={toggleLang}
              className="rounded-full border border-tango-teal/30 bg-tango-teal/10 px-2.5 py-1 text-xs font-bold text-tango-teal-dark transition active:scale-95 dark:text-tango-amber"
            >
              {lang === "vi" ? "🇻🇳 VI" : "🇬🇧 EN"}
            </button>
            <button
              onClick={toggleDarkMode}
              aria-label="Toggle theme"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-tango-ink transition active:scale-95 dark:border-slate-700 dark:bg-tango-obsidian dark:text-tango-amber"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Demo Role Switcher */}
        <div className="mt-2.5 flex items-center justify-between rounded-xl bg-tango-ivory p-1 dark:bg-tango-obsidian">
          {(["student", "teacher", "admin"] as UserRole[]).map((r) => {
            const active = role === r;
            return (
              <button
                key={r}
                onClick={() => setRole(r)}
                className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-tango-teal text-white shadow-sm"
                    : "text-slate-600 hover:text-tango-teal dark:text-slate-400"
                }`}
              >
                {t.roles[r]}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 pb-28 pt-4">
        {/* STUDENT TABS */}
        {role === "student" && activeTab === "home" && <StudentHome />}
        {role === "student" && activeTab === "classes" && <ClassBooking />}
        {role === "student" && activeTab === "packages" && <PackagesPayment />}
        {role === "student" && activeTab === "journey" && <StudentJourney />}

        {/* TEACHER TABS */}
        {role === "teacher" && activeTab === "scan" && <TeacherScanner />}
        {role === "teacher" && activeTab === "recap" && <TeacherRecapEvaluate mode="recap" />}
        {role === "teacher" && activeTab === "evaluate" && (
          <TeacherRecapEvaluate mode="evaluate" />
        )}

        {/* ADMIN TABS */}
        {role === "admin" && activeTab === "dashboard" && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-tango-ink dark:text-white">
              {t.adminRadarTitle}
            </h2>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-tango-rose/25 bg-tango-rose/10 p-3 text-center">
                <p className="text-2xl font-extrabold text-tango-rose">14</p>
                <p className="mt-1 text-[11px] font-semibold text-tango-ink dark:text-slate-200">
                  {t.adminLowCredit}
                </p>
              </div>
              <div className="rounded-2xl border border-tango-orange/25 bg-tango-orange/10 p-3 text-center">
                <p className="text-2xl font-extrabold text-tango-orange">9</p>
                <p className="mt-1 text-[11px] font-semibold text-tango-ink dark:text-slate-200">
                  {t.adminAbsent}
                </p>
              </div>
              <div className="rounded-2xl border border-tango-amber/35 bg-tango-amber/15 p-3 text-center">
                <p className="text-2xl font-extrabold text-tango-teal-dark dark:text-tango-amber">
                  3
                </p>
                <p className="mt-1 text-[11px] font-semibold text-tango-ink dark:text-slate-200">
                  {t.adminBirthday}
                </p>
              </div>
            </div>
            <button
              onClick={() => setActiveTab("payments")}
              className="w-full rounded-2xl bg-tango-teal py-3 text-xs font-bold text-white shadow-tango-soft"
            >
              {lang === "vi"
                ? `Mở Duyệt phí VietQR & Quản lý Gói (${pendingPaymentsCount} chờ duyệt)`
                : `Open VietQR Approval & Pass Manager (${pendingPaymentsCount} pending)`}
            </button>
          </div>
        )}
        {role === "admin" && activeTab === "payments" && <AdminPackagesPayments />}
        {role === "admin" && activeTab === "care" && <AdminCareRadar />}
      </main>

      {/* Floating AI Concierge Button (Student Mode) */}
      {role === "student" && (
        <button
          onClick={() => setConciergeOpen(true)}
          aria-label="Open Fa TANGO AI Concierge"
          className="fixed bottom-20 right-4 z-30 flex items-center gap-1.5 rounded-full bg-tango-warm px-3.5 py-2.5 text-xs font-bold text-white shadow-tango-glow transition hover:scale-105 active:scale-95"
        >
          <MessageCircleHeart className="h-4 w-4" />
          <span>{lang === "vi" ? "Tư vấn AI" : "AI Concierge"}</span>
        </button>
      )}

      {/* AI Concierge Drawer */}
      <AiConcierge />

      {/* Bottom Mobile Navigation Bar */}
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
    </div>
  );
}
