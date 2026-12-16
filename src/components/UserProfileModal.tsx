"use client";

import React from "react";
import {
  LogOut,
  Mail,
  Phone,
  Cake,
  QrCode,
  ShieldCheck,
  X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useApp } from "@/context/AppContext";

export default function UserProfileModal() {
  const {
    lang,
    currentUser,
    profileModalOpen,
    setProfileModalOpen,
    logoutAccount,
    userPasses,
    setActiveTab,
    t,
  } = useApp();

  if (!profileModalOpen || !currentUser) return null;

  const primaryPass = userPasses.find(
    (p) => p.status === "active" || p.status === "pending_activation",
  );

  const roleColors = {
    student: "bg-tango-teal/15 text-tango-teal-dark dark:text-teal-300",
    teacher: "bg-tango-orange/15 text-tango-orange",
    admin: "bg-tango-rose/15 text-tango-rose",
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm sm:items-center">
      <div className="max-h-[90dvh] overflow-auto break-words w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl dark:bg-tango-surface">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-tango-pass text-lg font-extrabold text-white">
              {currentUser.fullName.charAt(0).toUpperCase()}
            </div>
            <div>
              <h3 className="text-base font-extrabold text-tango-ink dark:text-white">
                {currentUser.fullName}
              </h3>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    roleColors[currentUser.role]
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {t.roles[currentUser.role]}
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  {currentUser.studentCode}
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={() => setProfileModalOpen(false)}
            className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Contact & Birthday info */}
        <div className="mt-4 space-y-1.5 rounded-2xl bg-tango-ivory p-3.5 text-xs dark:bg-tango-obsidian">
          <p className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Mail className="h-3.5 w-3.5 text-tango-teal" />
            {currentUser.email}
          </p>
          <p className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Phone className="h-3.5 w-3.5 text-tango-teal" />
            {currentUser.phone || "—"}
          </p>
          <p className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Cake className="h-3.5 w-3.5 text-tango-rose" />
            {currentUser.birthday || "—"}
          </p>
        </div>

        {/* Active Pass & Mini QR */}
        {currentUser.role === "student" && (
          <div className="mt-3 flex items-center justify-between rounded-2xl border border-tango-teal/20 p-3">
            <div className="text-xs">
              <p className="flex items-center gap-1 font-bold text-tango-teal dark:text-tango-amber">
                <QrCode className="h-3.5 w-3.5" />
                {primaryPass
                  ? lang === "vi"
                    ? primaryPass.nameVi
                    : primaryPass.nameEn
                  : lang === "vi"
                    ? "Chưa có gói tập"
                    : "No active pass"}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {primaryPass
                  ? primaryPass.remainingCredits === null
                    ? "Unlimited Wednesdays"
                    : `${primaryPass.remainingCredits} ${lang === "vi" ? "buổi còn lại" : "credits left"}`
                  : lang === "vi"
                    ? "Chọn 1 gói ở Trang chủ để bắt đầu"
                    : "Pick a pass on Home to get started"}
              </p>
            </div>
            <div className="rounded-xl bg-white p-1.5 shadow-sm">
              <QRCodeSVG
                value={currentUser.qrToken}
                size={56}
                fgColor="#074E49"
              />
            </div>
          </div>
        )}

        {/* Role-Specific Quick Shortcuts */}
        <div className="mt-3 space-y-2">
          {currentUser.role === "student" && (
            <button
              className="primary w-full"
              onClick={() => {
                setProfileModalOpen(false);
                setActiveTab("mypass");
              }}
            >
              {lang === "vi"
                ? "Gói của tôi & điểm danh"
                : "My passes & attendance"}
            </button>
          )}
          {currentUser.role === "teacher" && (
            <button
              onClick={() => {
                setProfileModalOpen(false);
                setActiveTab("scan");
              }}
              className="w-full rounded-xl bg-tango-teal py-2.5 text-xs font-bold text-white"
            >
              {lang === "vi"
                ? "Mở Máy quét QR Điểm danh"
                : "Open QR Attendance Scanner"}
            </button>
          )}
          {currentUser.role === "admin" && (
            <div className="flex gap-2">
              {["recap", "evaluate"].map((tab) => (
                <button
                  key={tab}
                  className="outlineBtn flex-1"
                  onClick={() => {
                    setProfileModalOpen(false);
                    setActiveTab(tab);
                  }}
                >
                  {tab === "recap" ? t.nav.recap : t.nav.evaluate}
                </button>
              ))}
            </div>
          )}
          {currentUser.role === "admin" && (
            <button
              onClick={() => {
                setProfileModalOpen(false);
                setActiveTab("dashboard");
              }}
              className="w-full rounded-xl bg-tango-teal py-2.5 text-xs font-bold text-white"
            >
              {lang === "vi"
                ? "Mở Bảng Quản trị Học viên & Giao dịch"
                : "Open Admin Member & Payment Tracker"}
            </button>
          )}

          <button
            onClick={logoutAccount}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-tango-rose/30 bg-tango-rose/10 py-2.5 text-xs font-bold text-tango-rose"
          >
            <LogOut className="h-3.5 w-3.5" />
            {lang === "vi" ? "Đăng xuất" : "Sign Out"}
          </button>
        </div>
      </div>
    </div>
  );
}
