"use client";

import React from "react";
import {
  Award,
  CalendarPlus,
  Flame,
  MessageCircleHeart,
  QrCode,
  Snowflake,
  Sparkles,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useApp } from "@/context/AppContext";
import { DEMO_STUDENT } from "@/lib/seedData";

function downloadIcs(title: string, location: string) {
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Fa TANGO//Wednesday Practilonga//EN",
    "BEGIN:VEVENT",
    "DTSTART:20261216T130000Z",
    "DTEND:20261216T160000Z",
    `SUMMARY:${title}`,
    `LOCATION:${location}`,
    "DESCRIPTION:Bring your QR Pass in the Fa TANGO app for 1-second check-in!",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "wednesday-practilonga-fa-tango.ics";
  a.click();
  URL.revokeObjectURL(url);
}

export default function StudentHome() {
  const {
    lang,
    t,
    currentUser,
    classes,
    userPasses,
    requestFreeze,
    setActiveTab,
    setConciergeOpen,
    studioSettings,
  } = useApp();

  const user = currentUser || DEMO_STUDENT;
  const primaryPass = userPasses[0];
  const nextClass = classes[0];
  const isLowCredit =
    primaryPass &&
    primaryPass.remainingCredits !== null &&
    primaryPass.remainingCredits <= 2;

  return (
    <div className="space-y-4">
      {/* Greeting + AI Concierge Quick CTA */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.greeting}, {user.fullName} ✨
          </p>
          <h2 className="text-lg font-bold text-tango-ink dark:text-white">
            {t.readyToDance}
          </h2>
        </div>
        <button
          onClick={() => setConciergeOpen(true)}
          className="flex shrink-0 items-center gap-1 rounded-full bg-tango-warm px-3 py-1.5 text-[11px] font-bold text-white shadow-sm transition active:scale-95"
        >
          <MessageCircleHeart className="h-3.5 w-3.5" />
          {lang === "vi" ? "Tư vấn AI" : "AI Help"}
        </button>
      </div>

      {/* Digital QR Pass Card */}
      <section className="relative overflow-hidden rounded-3xl bg-tango-pass p-5 text-white shadow-tango-soft">
        <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-tango-orange/30 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-10 -left-10 h-36 w-36 rounded-full bg-tango-rose/30 blur-2xl" />

        <div className="relative flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
              <QrCode className="h-3 w-3 text-tango-amber" />
              {t.myPass}
            </span>
            <h3 className="pt-1 text-lg font-bold">{user.fullName}</h3>
            <p className="text-xs text-teal-100">
              {user.studentCode} ·{" "}
              {user.danceRole === "follower" ? t.follower : t.leader}
            </p>
            {primaryPass && (
              <div className="pt-1">
                <span className="inline-block rounded-lg bg-tango-amber/20 px-2 py-0.5 text-[11px] font-bold text-tango-amber">
                  {lang === "vi" ? primaryPass.nameVi : primaryPass.nameEn}
                </span>
                {primaryPass.status === "pending_activation" && (
                  <p className="mt-1 text-[11px] text-teal-100">
                    ⏳{" "}
                    {lang === "vi"
                      ? "Hạn dùng sẽ bắt đầu từ buổi quét QR đầu tiên"
                      : "Validity starts on your 1st QR check-in"}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white p-2 shadow-md">
            <QRCodeSVG value={user.qrToken} size={76} fgColor="#074E49" />
          </div>
        </div>

        <div className="relative mt-4 grid grid-cols-3 gap-2 border-t border-white/15 pt-3 text-center">
          <div>
            <p className="text-[11px] text-teal-100">{t.creditsLeft}</p>
            <p className="text-lg font-extrabold text-tango-amber">
              {primaryPass?.remainingCredits === null
                ? "∞"
                : primaryPass?.remainingCredits ?? 0}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-teal-100">{t.streak}</p>
            <p className="flex items-center justify-center gap-1 text-lg font-extrabold">
              <Flame className="h-4 w-4 text-tango-orange" />
              {user.currentStreak}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-teal-100">{t.totalClasses}</p>
            <p className="text-lg font-extrabold">{user.totalAttended}</p>
          </div>
        </div>

        {/* 2-Week Freeze button for 6-Month Unlimited Pass */}
        {primaryPass && primaryPass.freezeDaysAllowed > 0 && !primaryPass.freezeUsed && (
          <button
            onClick={() => requestFreeze(primaryPass.id)}
            className="relative mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/15 py-2 text-xs font-bold text-white transition hover:bg-white/25"
          >
            <Snowflake className="h-3.5 w-3.5 text-tango-amber" />
            {lang === "vi"
              ? "Đăng ký bảo lưu 2 tuần miễn phí (+14 ngày)"
              : "Activate 1 Free 2-Week Freeze (+14 days)"}
          </button>
        )}
      </section>

      {/* Birthday Care Banner */}
      <div className="flex items-center gap-3 rounded-2xl border border-tango-amber/40 bg-tango-amber/15 p-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tango-amber/30 text-lg">
          🎂
        </div>
        <div className="text-xs">
          <p className="font-bold text-tango-ink dark:text-tango-amber">
            {lang === "vi"
              ? "Chúc mừng tuần sinh nhật Minh Anh!"
              : "Happy Birthday Week, Minh Anh!"}
          </p>
          <p className="text-slate-600 dark:text-slate-300">
            {lang === "vi"
              ? "Dùng mã TANGOBDAY để nhận 1 tối Wednesday Practilonga miễn phí."
              : "Use code TANGOBDAY for 1 free Wednesday Practilonga night."}
          </p>
        </div>
      </div>

      {/* Low Credit Alert */}
      {isLowCredit && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-tango-rose/30 bg-tango-rose/10 p-3.5">
          <div>
            <p className="text-sm font-bold text-tango-rose-dark dark:text-tango-rose">
              {t.lowCreditAlert}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t.lowCreditSub}
            </p>
          </div>
          <button
            onClick={() => setActiveTab("packages")}
            className="shrink-0 rounded-xl bg-tango-rose px-3 py-2 text-xs font-bold text-white shadow-tango-glow transition active:scale-95"
          >
            {t.renewNow}
          </button>
        </div>
      )}

      {/* Upcoming Wednesday Practilonga + .ics Calendar Export */}
      <div className="rounded-2xl border border-tango-teal/15 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-tango-surface">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-tango-teal dark:text-tango-amber">
            {t.upcomingClass}
          </span>
          <span className="rounded-full bg-tango-orange/15 px-2.5 py-0.5 text-[11px] font-bold text-tango-orange">
            {lang === "vi" ? nextClass.dayLabelVi : nextClass.dayLabelEn}
          </span>
        </div>
        <h4 className="mt-1.5 text-base font-bold text-tango-ink dark:text-white">
          {lang === "vi" ? nextClass.titleVi : nextClass.titleEn}
        </h4>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          20:00 – 23:00 · {studioSettings.venueName}
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={() =>
              downloadIcs(
                lang === "vi" ? nextClass.titleVi : nextClass.titleEn,
                studioSettings.venueAddress
              )
            }
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-tango-teal/30 bg-tango-teal/10 py-2 text-xs font-bold text-tango-teal-dark transition active:scale-95 dark:text-tango-amber"
          >
            <CalendarPlus className="h-4 w-4" />
            {t.addToCalendar}
          </button>
          <button
            onClick={() => setActiveTab("classes")}
            className="rounded-xl bg-tango-teal px-4 py-2 text-xs font-bold text-white transition active:scale-95"
          >
            {lang === "vi" ? "Xem tất cả" : "All Classes"}
          </button>
        </div>
      </div>

      {/* Recognition & Milestones */}
      <div className="rounded-2xl border border-tango-amber/30 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-tango-surface">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="flex items-center gap-1.5 text-tango-ink dark:text-white">
            <Award className="h-4 w-4 text-tango-amber" />
            {t.milestoneTitle}
          </span>
          <span className="text-tango-orange">18 / 20</span>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div className="tango-ribbon-bar h-full w-[90%] rounded-full" />
        </div>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          {t.milestoneDesc}
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-tango-teal/10 px-2.5 py-1 text-[11px] font-bold text-tango-teal dark:text-teal-300">
            <Sparkles className="h-3 w-3" /> Newcomer
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-tango-orange/15 px-2.5 py-1 text-[11px] font-bold text-tango-orange">
            🔥 6-Week Streak
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-tango-rose/10 px-2.5 py-1 text-[11px] font-bold text-tango-rose">
            🌹 10+ Nights Club
          </span>
        </div>
      </div>
    </div>
  );
}
