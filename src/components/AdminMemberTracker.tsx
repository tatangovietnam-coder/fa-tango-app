"use client";

import React, { useState } from "react";
import {
  CalendarCheck2,
  Download,
  Search,
  Ticket,
  Users,
} from "lucide-react";
import { useApp } from "@/context/AppContext";

function exportMembersCsv(
  rows: (string | number)[][],
  headers: string[]
) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [
    headers.map(esc).join(","),
    ...rows.map((r) => r.map(esc).join(",")),
  ].join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "ta-tango-members-passes-attendance.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminMemberTracker() {
  const { lang, members, payments, attendanceLogs } = useApp();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "pending_activation" | "none">("all");

  const verifiedRevenue = payments
    .filter((p) => p.status === "approved")
    .reduce((sum, p) => sum + p.amountVnd, 0);

  const filtered = members.filter((m) => {
    const matchesStatus = statusFilter === "all" || m.passStatus === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      m.fullName.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.phone.toLowerCase().includes(q) ||
      m.studentCode.toLowerCase().includes(q) ||
      m.activePassNameVi.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const handleExport = () => {
    exportMembersCsv(
      members.map((m) => [
        m.studentCode,
        m.fullName,
        m.email,
        m.phone,
        m.birthday,
        lang === "vi" ? m.activePassNameVi : m.activePassNameEn,
        m.passStatus,
        m.remainingCredits === null ? "Unlimited" : m.remainingCredits,
        m.expiresAt || "Pending 1st scan",
        m.totalAttended,
        m.attendedDates.join(" | "),
      ]),
      [
        "Code",
        "Full Name",
        "Email",
        "Phone",
        "Birthday",
        "Purchased Pass",
        "Pass Status",
        "Credits Left",
        "Expires At",
        "Total Attended",
        "Check-in History",
      ]
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-base font-extrabold text-tango-ink dark:text-white">
            <Users className="h-5 w-5 text-tango-teal" />
            {lang === "vi" ? "Quản trị Học viên, Gói & Điểm danh" : "Member, Pass & Attendance Tracker"}
          </h2>
          <p className="text-[11px] text-slate-500">
            {lang === "vi"
              ? "Tự động cập nhật khi giao dịch được xác thực hoặc quét QR điểm danh."
              : "Auto-updated when transactions are verified or QR check-ins occur."}
          </p>
        </div>
        <button
          onClick={handleExport}
          className="flex shrink-0 items-center gap-1 rounded-xl bg-tango-teal px-3 py-2 text-[11px] font-bold text-white"
        >
          <Download className="h-3.5 w-3.5" />
          CSV
        </button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-tango-teal/20 bg-white p-3 dark:border-slate-800 dark:bg-tango-surface">
          <p className="text-xl font-extrabold text-tango-teal dark:text-tango-amber">
            {members.length}
          </p>
          <p className="text-[10px] font-semibold text-slate-500">
            {lang === "vi" ? "Học viên" : "Members"}
          </p>
        </div>
        <div className="rounded-2xl border border-tango-orange/25 bg-white p-3 dark:border-slate-800 dark:bg-tango-surface">
          <p className="text-xl font-extrabold text-tango-orange">
            {attendanceLogs.length}
          </p>
          <p className="text-[10px] font-semibold text-slate-500">
            {lang === "vi" ? "Lượt điểm danh" : "Check-ins"}
          </p>
        </div>
        <div className="rounded-2xl border border-tango-rose/25 bg-white p-3 dark:border-slate-800 dark:bg-tango-surface">
          <p className="text-sm font-extrabold text-tango-rose">
            {(verifiedRevenue / 1000).toLocaleString("vi-VN")}k₫
          </p>
          <p className="mt-1 text-[10px] font-semibold text-slate-500">
            {lang === "vi" ? "Đã xác thực" : "Verified Rev"}
          </p>
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              lang === "vi"
                ? "Tìm theo tên, email, SĐT, mã HV hoặc tên gói..."
                : "Search by name, email, phone, code, or pass..."
            }
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs outline-none focus:border-tango-teal dark:border-slate-700 dark:bg-tango-surface"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 text-[11px] font-bold">
          {[
            { id: "all", vi: "Tất cả", en: "All" },
            { id: "active", vi: "Đang hoạt động", en: "Active" },
            { id: "pending_activation", vi: "Chờ check-in đầu", en: "Pending 1st Scan" },
            { id: "none", vi: "Chưa mua gói", en: "No Pass" },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() =>
                setStatusFilter(
                  f.id as "all" | "active" | "pending_activation" | "none"
                )
              }
              className={`shrink-0 rounded-full px-3 py-1 transition ${
                statusFilter === f.id
                  ? "bg-tango-teal text-white"
                  : "border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-tango-surface dark:text-slate-300"
              }`}
            >
              {lang === "vi" ? f.vi : f.en}
            </button>
          ))}
        </div>
      </div>

      {/* Member Cards with Pass & Check-in History */}
      <div className="space-y-3">
        {filtered.map((m) => (
          <div
            key={m.id}
            className="rounded-2xl border border-tango-teal/15 bg-white p-4 text-xs shadow-sm dark:border-slate-800 dark:bg-tango-surface"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-tango-ink dark:text-white">
                  {m.fullName}{" "}
                  <span className="font-mono text-[11px] font-normal text-slate-400">
                    ({m.studentCode})
                  </span>
                </p>
                <p className="text-[11px] text-slate-500">
                  {m.email} · {m.phone} · 🎂 {m.birthday}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  m.passStatus === "active"
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : m.passStatus === "pending_activation"
                    ? "bg-tango-amber/25 text-tango-orange"
                    : "bg-slate-200 text-slate-500 dark:bg-slate-800"
                }`}
              >
                {m.passStatus === "active"
                  ? lang === "vi"
                    ? "Đang dùng"
                    : "Active"
                  : m.passStatus === "pending_activation"
                  ? lang === "vi"
                    ? "Chờ quét đầu"
                    : "Pending Scan"
                  : lang === "vi"
                  ? "Chưa có gói"
                  : "No Pass"}
              </span>
            </div>

            {/* Purchased Pass Summary */}
            <div className="mt-2.5 flex items-center justify-between rounded-xl bg-tango-ivory px-3 py-2 dark:bg-tango-obsidian">
              <span className="flex items-center gap-1.5 font-bold text-tango-teal-dark dark:text-tango-amber">
                <Ticket className="h-3.5 w-3.5" />
                {lang === "vi" ? m.activePassNameVi : m.activePassNameEn}
              </span>
              <span className="font-bold text-tango-rose">
                {m.remainingCredits === null
                  ? "Unlimited ∞"
                  : `${m.remainingCredits} ${lang === "vi" ? "buổi" : "left"}`}
              </span>
            </div>

            {/* Attendance Metrics & Dates */}
            <div className="mt-2.5 border-t border-slate-100 pt-2 dark:border-slate-800">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-1">
                  <CalendarCheck2 className="h-3.5 w-3.5 text-tango-teal" />
                  {lang === "vi" ? "Tổng buổi đã tham gia:" : "Total attended:"}{" "}
                  <strong>{m.totalAttended}</strong>
                </span>
                {m.expiresAt && (
                  <span className="text-slate-400">
                    {lang === "vi" ? "Hạn:" : "Exp:"} {m.expiresAt}
                  </span>
                )}
              </div>
              {m.attendedDates.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {m.attendedDates.slice(0, 4).map((dt, idx) => (
                    <span
                      key={idx}
                      className="rounded-md bg-tango-teal/10 px-2 py-0.5 text-[10px] font-medium text-tango-teal-dark dark:text-teal-300"
                    >
                      ✓ {dt}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
