"use client";

import React, { useState } from "react";
import {
  Cake,
  Check,
  ClockAlert,
  Copy,
  Download,
  HeartHandshake,
  Sparkles,
} from "lucide-react";
import { useApp } from "@/context/AppContext";

interface CareCandidate {
  id: string;
  studentCode: string;
  name: string;
  phone: string;
  category: "low_credit" | "absent" | "birthday";
  detailVi: string;
  detailEn: string;
  msgVi: string;
  msgEn: string;
}

const CARE_CANDIDATES: CareCandidate[] = [
  {
    id: "care-1",
    studentCode: "FT-0128",
    name: "Minh Anh Nguyễn",
    phone: "0908 123 456",
    category: "low_credit",
    detailVi: "Còn 2 buổi (Gói 10 buổi)",
    detailEn: "2 credits left (10-Session Pass)",
    msgVi:
      "Chào Minh Anh 🌹 Gói tập Fa TANGO của bạn còn 2 buổi nữa nhé! Bạn có thể xem gói 3-Month Unlimited (1,150k · ~88.5k/tối) trên app để tiết kiệm hơn cho mỗi tối Thứ Tư tại CECI nha.",
    msgEn:
      "Hi Minh Anh 🌹 You have 2 sessions left on your Fa TANGO pass! Check out our 3-Month Unlimited (1,150k · ~88.5k/night) in the app to save more every Wednesday at CECI.",
  },
  {
    id: "care-2",
    studentCode: "FT-0084",
    name: "Hoàng Nam Lê",
    phone: "0912 889 221",
    category: "low_credit",
    detailVi: "Còn 1 buổi · Hạn 30/12",
    detailEn: "1 credit left · Exp Dec 30",
    msgVi:
      "Chào Nam! Thẻ Fa TANGO của bạn còn 1 buổi cuối. Hẹn gặp bạn tối Thứ Tư này (20:00–23:00 tại CECI) nhé!",
    msgEn:
      "Hi Nam! You have 1 session left on your Fa TANGO pass. Hope to see you this Wednesday (8:00–11:00 PM at CECI)!",
  },
  {
    id: "care-3",
    studentCode: "FT-0051",
    name: "Claire Martin",
    phone: "0934 556 778",
    category: "absent",
    detailVi: "Vắng mặt 21 ngày",
    detailEn: "Absent 21 days",
    msgVi:
      "Chào Claire 🌹 Lâu rồi chưa thấy bạn trên sàn Wednesday Practilonga! Mọi người ở Fa TANGO nhớ bạn lắm — tuần này ghé CECI nhảy vài tanda thư giãn nhé!",
    msgEn:
      "Hi Claire 🌹 We've missed you on the Wednesday Practilonga floor! Hope everything is going great — come join us at CECI this Wednesday for a few relaxing tandas!",
  },
  {
    id: "care-4",
    studentCode: "FT-0115",
    name: "Quốc Bảo Phạm",
    phone: "0977 321 654",
    category: "absent",
    detailVi: "Vắng mặt 16 ngày",
    detailEn: "Absent 16 days",
    msgVi:
      "Chào Bảo! Dạo này công việc bận không bạn? Thứ Tư này Fa TANGO có playlist cực đẹp tại CECI, rảnh ghé nhảy cùng mọi người nhé!",
    msgEn:
      "Hi Bao! Hope work has been treating you well. We've got a wonderful playlist at CECI this Wednesday — drop by whenever you're free!",
  },
  {
    id: "care-5",
    studentCode: "FT-0128",
    name: "Minh Anh Nguyễn",
    phone: "0908 123 456",
    category: "birthday",
    detailVi: "Sinh nhật: 19/12 (3 ngày nữa)",
    detailEn: "Birthday: Dec 19 (in 3 days)",
    msgVi:
      "Chúc mừng sinh nhật Minh Anh 🎂🌹! Fa TANGO gửi tặng bạn 1 tối Wednesday Practilonga miễn phí (mã TANGOBDAY) trong tuần sinh nhật. Hẹn gặp bạn trên sàn nhảy nhé!",
    msgEn:
      "Happy Birthday Minh Anh 🎂🌹! Fa TANGO gifts you 1 free Wednesday Practilonga night (code TANGOBDAY) this birthday week. See you on the dance floor!",
  },
];

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) =>
    `"${String(val).replace(/"/g, '""')}"`;
  const csvBody = [
    headers.map(escape).join(","),
    ...rows.map((r) => r.map(escape).join(",")),
  ].join("\r\n");
  // Add UTF-8 BOM so Microsoft Excel displays Vietnamese accents properly
  const blob = new Blob(["\uFEFF" + csvBody], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminCareRadar() {
  const { lang, attendanceLogs, payments } = useApp();
  const [filter, setFilter] = useState<"all" | "low_credit" | "absent" | "birthday">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [contactedIds, setContactedIds] = useState<string[]>([]);

  const visible =
    filter === "all"
      ? CARE_CANDIDATES
      : CARE_CANDIDATES.filter((c) => c.category === filter);

  const handleCopy = (item: CareCandidate) => {
    const text = lang === "vi" ? item.msgVi : item.msgEn;
    navigator.clipboard?.writeText(text);
    setCopiedId(item.id);
    if (!contactedIds.includes(item.id)) {
      setContactedIds((prev) => [...prev, item.id]);
    }
    setTimeout(() => setCopiedId(null), 1800);
  };

  const exportAttendanceCsv = () => {
    downloadCsv(
      "fa-tango-attendance.csv",
      ["Time", "Student Code", "Student Name", "Session", "Method", "Note"],
      attendanceLogs.map((l) => [
        l.checkedInAt,
        l.studentCode,
        l.studentName,
        lang === "vi" ? l.classTitleVi : l.classTitleEn,
        l.method,
        lang === "vi" ? l.noteVi : l.noteEn,
      ])
    );
  };

  const exportPaymentsCsv = () => {
    downloadCsv(
      "fa-tango-payments.csv",
      ["Created At", "Student Code", "Student Name", "Package", "Amount VND", "Transfer Code", "Status"],
      payments.map((p) => [
        p.createdAt,
        p.studentCode,
        p.studentName,
        lang === "vi" ? p.packageNameVi : p.packageNameEn,
        p.amountVnd,
        p.transferCode,
        p.status,
      ])
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="flex items-center gap-1.5 text-base font-bold text-tango-ink dark:text-white">
          <HeartHandshake className="h-5 w-5 text-tango-rose" />
          {lang === "vi" ? "Radar Chăm sóc & Báo cáo CSV" : "Care Radar & CSV Reports"}
        </h2>
        <p className="text-xs text-slate-500">
          {lang === "vi"
            ? "Copy mẫu tin nhắn song ngữ 1 chạm để gửi qua Zalo/WhatsApp (0đ phí SMS)."
            : "1-tap bilingual message templates for Zalo/WhatsApp ($0 SMS cost)."}
        </p>
      </div>

      {/* Category Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 text-xs">
        {[
          { id: "all", vi: "Tất cả (5)", en: "All (5)" },
          { id: "low_credit", vi: "Sắp hết buổi", en: "Low Credits" },
          { id: "absent", vi: "Vắng > 14 ngày", en: "Absent > 14d" },
          { id: "birthday", vi: "Sinh nhật", en: "Birthdays" },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() =>
              setFilter(f.id as "all" | "low_credit" | "absent" | "birthday")
            }
            className={`shrink-0 rounded-full px-3 py-1.5 font-bold transition ${
              filter === f.id
                ? "bg-tango-teal text-white"
                : "border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-tango-surface dark:text-slate-300"
            }`}
          >
            {lang === "vi" ? f.vi : f.en}
          </button>
        ))}
      </div>

      {/* Candidate Cards */}
      <div className="space-y-2.5">
        {visible.map((item) => {
          const contacted = contactedIds.includes(item.id);
          return (
            <div
              key={item.id}
              className="rounded-2xl border border-tango-teal/15 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-tango-surface"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    {item.category === "birthday" && (
                      <Cake className="h-3.5 w-3.5 text-tango-amber" />
                    )}
                    {item.category === "low_credit" && (
                      <Sparkles className="h-3.5 w-3.5 text-tango-rose" />
                    )}
                    {item.category === "absent" && (
                      <ClockAlert className="h-3.5 w-3.5 text-tango-orange" />
                    )}
                    <p className="text-sm font-bold text-tango-ink dark:text-white">
                      {item.name}
                    </p>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {item.studentCode} · {item.phone} ·{" "}
                    <strong className="text-tango-rose">
                      {lang === "vi" ? item.detailVi : item.detailEn}
                    </strong>
                  </p>
                </div>
                {contacted && (
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    ✓ {lang === "vi" ? "Đã nhắn" : "Sent"}
                  </span>
                )}
              </div>

              <p className="mt-2 rounded-xl bg-tango-ivory p-2.5 text-[11px] leading-relaxed text-slate-600 dark:bg-tango-obsidian dark:text-slate-300">
                {lang === "vi" ? item.msgVi : item.msgEn}
              </p>

              <button
                onClick={() => handleCopy(item)}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-tango-teal/15 py-2 text-xs font-bold text-tango-teal-dark transition active:scale-95 dark:text-tango-amber"
              >
                {copiedId === item.id ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    {lang === "vi"
                      ? "Đã copy! Dán vào Zalo / WhatsApp ngay"
                      : "Copied! Paste into Zalo / WhatsApp"}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    {lang === "vi"
                      ? "Copy mẫu tin nhắn chăm sóc"
                      : "Copy Care Message"}
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Export CSV Section */}
      <div className="rounded-2xl border border-tango-teal/20 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-tango-surface">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          {lang === "vi" ? "Xuất báo cáo Excel / CSV" : "Export Excel / CSV Reports"}
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            onClick={exportAttendanceCsv}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-tango-teal py-2.5 text-xs font-bold text-white"
          >
            <Download className="h-3.5 w-3.5" />
            {lang === "vi" ? "Điểm danh (.csv)" : "Attendance (.csv)"}
          </button>
          <button
            onClick={exportPaymentsCsv}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-tango-orange py-2.5 text-xs font-bold text-white"
          >
            <Download className="h-3.5 w-3.5" />
            {lang === "vi" ? "Doanh thu (.csv)" : "Payments (.csv)"}
          </button>
        </div>
      </div>
    </div>
  );
}
