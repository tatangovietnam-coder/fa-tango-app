"use client";

import React, { useState } from "react";
import { CheckCircle2, Clock, MapPin, Users, XCircle } from "lucide-react";
import { useApp } from "@/context/AppContext";

function calendar(c: import("@/lib/types").TangoClass) {
  const utc = (d: string) =>
    new Date(d).toISOString().replace(/[-:]/g, "").replace(".000", "");
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ta.Tango//Classes//VI",
    "BEGIN:VEVENT",
    "UID:" + c.id + "@tatango",
    "DTSTAMP:" +
      utc(new Date(Math.floor(Date.now() / 1000) * 1000).toISOString()),
    "DTSTART:" + utc(c.startTime),
    "DTEND:" + utc(c.endTime),
    "SUMMARY:" + c.titleVi,
    "LOCATION:" + c.location,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  return "data:text/calendar;charset=utf-8," + encodeURIComponent(body);
}
export default function ClassBooking() {
  const { lang, t, classes, enrollments, bookClass, cancelBooking } = useApp();
  const [selectedRole, setSelectedRole] = useState<"leader" | "follower">(
    "follower",
  );
  const [partnerInputs, setPartnerInputs] = useState<Record<string, string>>(
    {},
  );
  const [levelFilter, setLevelFilter] = useState<string>("all");

  const filtered =
    levelFilter === "all"
      ? classes
      : classes.filter((c) => c.level === levelFilter);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-tango-ink dark:text-white">
          {lang === "vi"
            ? "Đăng ký Lớp & Practilonga"
            : "Classes & Practilonga"}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {lang === "vi"
            ? "Tự động cân bằng Leader / Follower · Xếp danh sách chờ nếu lệch cặp."
            : "Automatic Leader / Follower balance · Instant Waitlist when a role is full."}
        </p>
      </div>

      {/* Dance Role Selector */}
      <div className="rounded-2xl border border-tango-teal/20 bg-white p-3 dark:border-slate-800 dark:bg-tango-surface">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          {lang === "vi" ? "Vai trò bạn đăng ký:" : "Book as:"}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setSelectedRole("leader")}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              selectedRole === "leader"
                ? "bg-tango-teal text-white shadow-sm"
                : "bg-tango-teal/10 text-tango-teal-dark dark:text-teal-300"
            }`}
          >
            🕺 {t.leader}
          </button>
          <button
            onClick={() => setSelectedRole("follower")}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              selectedRole === "follower"
                ? "bg-tango-rose text-white shadow-sm"
                : "bg-tango-rose/10 text-tango-rose"
            }`}
          >
            💃 {t.follower}
          </button>
        </div>
      </div>

      {/* Level Filter */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 text-xs">
        {[
          { id: "all", vi: "Tất cả", en: "All" },
          { id: "all_levels", vi: "Practilonga", en: "Practilonga" },
          { id: "beginner", vi: "Cơ bản", en: "Beginner" },
          { id: "improver", vi: "Improver", en: "Improver" },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setLevelFilter(f.id)}
            className={`shrink-0 rounded-full px-3 py-1 font-semibold transition ${
              levelFilter === f.id
                ? "bg-tango-teal text-white"
                : "border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-tango-surface dark:text-slate-300"
            }`}
          >
            {lang === "vi" ? f.vi : f.en}
          </button>
        ))}
      </div>

      {/* Class Cards */}
      <div className="space-y-3">
        {filtered.map((cls) => {
          const enrollment = enrollments.find((e) => e.classId === cls.id);
          const leaderLeft = Math.max(0, cls.maxLeaders - cls.enrolledLeaders);
          const followerLeft = Math.max(
            0,
            cls.maxFollowers - cls.enrolledFollowers,
          );
          const roleFull =
            selectedRole === "leader" ? leaderLeft === 0 : followerLeft === 0;

          return (
            <div
              key={cls.id}
              className="rounded-2xl border border-tango-teal/15 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-tango-surface"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-tango-orange/15 px-2.5 py-0.5 text-[11px] font-bold text-tango-orange">
                  {lang === "vi" ? cls.dayLabelVi : cls.dayLabelEn}
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  {cls.teacherName}
                </span>
              </div>

              <h3 className="mt-2 text-base font-bold text-tango-ink dark:text-white">
                {lang === "vi" ? cls.titleVi : cls.titleEn}
              </h3>

              <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-tango-teal" />
                  {cls.timeRange}
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-tango-rose" />
                  {cls.location}
                </span>
              </div>

              {/* Leader / Follower Capacity Bars */}
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-tango-teal/10 p-2">
                  <div className="flex items-center justify-between font-semibold text-tango-teal dark:text-teal-300">
                    <span>{t.leader}</span>
                    <span>
                      {cls.enrolledLeaders}/{cls.maxLeaders}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                    {leaderLeft > 0
                      ? `${leaderLeft} ${t.spotsLeft}`
                      : t.fullWaitlist}
                  </p>
                </div>
                <div className="rounded-xl bg-tango-rose/10 p-2">
                  <div className="flex items-center justify-between font-semibold text-tango-rose">
                    <span>{t.follower}</span>
                    <span>
                      {cls.enrolledFollowers}/{cls.maxFollowers}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                    {followerLeft > 0
                      ? `${followerLeft} ${t.spotsLeft}`
                      : t.fullWaitlist}
                  </p>
                </div>
              </div>

              {enrollment?.status === "confirmed" && (
                <a
                  className="accent text-sm underline"
                  download="Ta.Tango.ics"
                  href={calendar(cls)}
                >
                  {t.addToCalendar}
                </a>
              )}
              {enrollment ? (
                <div className="mt-3 flex items-center justify-between rounded-xl bg-emerald-500/10 px-3 py-2 text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    {enrollment.status === "confirmed"
                      ? lang === "vi"
                        ? `Đã giữ chỗ (${enrollment.danceRole === "leader" ? "Leader" : "Follower"})`
                        : `Confirmed (${enrollment.danceRole})`
                      : lang === "vi"
                        ? "Đang ở Danh sách chờ (Waitlist)"
                        : "On Waitlist"}
                  </span>
                  <button
                    onClick={() => cancelBooking(cls.id)}
                    className="flex items-center gap-1 font-semibold text-tango-rose hover:underline"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    {lang === "vi" ? "Hủy" : "Cancel"}
                  </button>
                </div>
              ) : (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 shrink-0 text-slate-400" />
                    <input
                      type="text"
                      value={partnerInputs[cls.id] || ""}
                      onChange={(e) =>
                        setPartnerInputs((prev) => ({
                          ...prev,
                          [cls.id]: e.target.value,
                        }))
                      }
                      placeholder={
                        lang === "vi"
                          ? "Tên bạn nhảy đi cùng (không bắt buộc)"
                          : "Partner name (optional)"
                      }
                      className="w-full rounded-xl border border-slate-200 bg-tango-ivory px-3 py-1.5 text-xs outline-none focus:border-tango-teal dark:border-slate-700 dark:bg-tango-obsidian"
                    />
                  </div>
                  <button
                    onClick={() =>
                      bookClass(cls.id, selectedRole, partnerInputs[cls.id])
                    }
                    className={`w-full rounded-xl py-2.5 text-xs font-bold text-white transition active:scale-95 ${
                      roleFull
                        ? "bg-tango-orange shadow-sm"
                        : "bg-tango-teal shadow-tango-soft"
                    }`}
                  >
                    {roleFull
                      ? lang === "vi"
                        ? `Vào danh sách chờ (${selectedRole === "leader" ? "Leader" : "Follower"})`
                        : `Join Waitlist (${selectedRole})`
                      : lang === "vi"
                        ? `Đăng ký ngay (${selectedRole === "leader" ? "Leader" : "Follower"})`
                        : `Reserve Spot (${selectedRole})`}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
