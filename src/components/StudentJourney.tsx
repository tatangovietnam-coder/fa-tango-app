"use client";

import React, { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  PlayCircle,
  Star,
  TrendingUp,
} from "lucide-react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import { useApp } from "@/context/AppContext";

export default function StudentJourney() {
  const {
    lang,
    evaluations,
    attendanceLogs,
    classRecaps,
    studentFeedbacks,
    submitStudentFeedback,
  } = useApp();

  const [subTab, setSubTab] = useState<"skills" | "recap">("skills");
  const [rating, setRating] = useState(5);
  const [pace, setPace] = useState<"too_slow" | "just_right" | "too_fast">(
    "just_right",
  );
  const [comment, setComment] = useState("");
  const [fbSent, setFbSent] = useState(false);

  const latestEval = evaluations[0];
  const radarData = latestEval
    ? [
        {
          skill: lang === "vi" ? "Tư thế" : "Posture",
          score: latestEval.posture,
        },
        { skill: lang === "vi" ? "Ôm" : "Embrace", score: latestEval.embrace },
        { skill: lang === "vi" ? "Bước đi" : "Walk", score: latestEval.walk },
        {
          skill: lang === "vi" ? "Cảm nhạc" : "Musicality",
          score: latestEval.musicality,
        },
        {
          skill: lang === "vi" ? "Kết nối" : "Connection",
          score: latestEval.connection,
        },
      ]
    : [];

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !attendanceLogs.length ||
      !(await submitStudentFeedback({
        classId: attendanceLogs[0].classId,
        rating,
        pace,
        comment: comment.trim(),
      }))
    )
      return;
    setComment("");
    setFbSent(true);
    setTimeout(() => setFbSent(false), 2200);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 shadow-sm dark:bg-tango-surface">
        <button
          onClick={() => setSubTab("skills")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
            subTab === "skills"
              ? "bg-tango-teal text-white"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          <TrendingUp className="h-3.5 w-3.5" />
          {lang === "vi" ? "5 Kỹ năng Tango" : "5 Tango Skills"}
        </button>
        <button
          onClick={() => setSubTab("recap")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
            subTab === "recap"
              ? "bg-tango-teal text-white"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          {lang === "vi" ? "Ôn bài & Đánh giá" : "Recap & Feedback"}
        </button>
      </div>

      {/* TAB 1: 5-SKILL RADAR & TEACHER NOTES */}
      {subTab === "skills" && !latestEval && (
        <p>
          {lang === "vi"
            ? "Chưa có nhận xét từ giáo viên."
            : "No teacher evaluations yet."}
        </p>
      )}
      {subTab === "skills" && latestEval && (
        <>
          <div className="rounded-3xl border border-tango-teal/20 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-tango-surface">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-tango-ink dark:text-white">
                {lang === "vi"
                  ? "Biểu đồ tiến bộ của bạn"
                  : "Your Tango Skill Radar"}
              </h3>
              <span className="rounded-full bg-tango-amber/20 px-2.5 py-0.5 text-[11px] font-bold text-tango-orange">
                {latestEval.date}
              </span>
            </div>

            <div className="mt-2 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#cbd5e1" strokeOpacity={0.5} />
                  <PolarAngleAxis
                    dataKey="skill"
                    tick={{ fill: "#0D7A72", fontSize: 11, fontWeight: 700 }}
                  />
                  <PolarRadiusAxis
                    domain={[0, 10]}
                    tick={false}
                    axisLine={false}
                  />
                  <Radar
                    dataKey="score"
                    stroke="#F24B59"
                    fill="#F77F38"
                    fillOpacity={0.45}
                    strokeWidth={2}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {lang === "vi"
                ? "Lời khuyên từ Giáo viên"
                : "Personal Coach Notes"}
            </h4>
            {evaluations.map((ev) => (
              <div
                key={ev.id}
                className="rounded-2xl border border-tango-teal/15 bg-white p-4 text-xs shadow-sm dark:border-slate-800 dark:bg-tango-surface"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-tango-teal dark:text-tango-amber">
                    {ev.teacherName}
                  </span>
                  <span className="text-[11px] text-slate-400">{ev.date}</span>
                </div>
                <p className="mt-1.5 leading-relaxed text-slate-600 dark:text-slate-300">
                  “{lang === "vi" ? ev.noteVi : ev.noteEn}”
                </p>
              </div>
            ))}
          </div>
        </>
      )}

      {/* TAB 2: CLASS RECAP & POST-CLASS FEEDBACK */}
      {subTab === "recap" && (
        <>
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {lang === "vi"
                ? "Bài ôn tập sau buổi học (Class Recap)"
                : "Post-Class Recaps"}
            </h3>
            {!classRecaps.length && (
              <p>{lang === "vi" ? "Chưa có bài ôn tập." : "No recaps yet."}</p>
            )}
            {classRecaps.map((recap) => (
              <div
                key={recap.id}
                className="rounded-2xl border border-tango-teal/20 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-tango-surface"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-tango-teal dark:text-tango-amber">
                    {recap.date}
                  </span>
                  <span className="text-slate-400">{recap.teacherName}</span>
                </div>
                <h4 className="mt-1 text-sm font-bold text-tango-ink dark:text-white">
                  {lang === "vi" ? recap.classTitleVi : recap.classTitleEn}
                </h4>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {lang === "vi" ? recap.summaryVi : recap.summaryEn}
                </p>
                <ul className="mt-2.5 space-y-1 text-xs text-slate-700 dark:text-slate-200">
                  {(lang === "vi" ? recap.keyPointsVi : recap.keyPointsEn).map(
                    (pt, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-tango-rose">•</span>
                        <span>{pt}</span>
                      </li>
                    ),
                  )}
                </ul>
                {recap.videoUrl && (
                  <a
                    href={recap.videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-tango-teal/15 py-2 text-xs font-bold text-tango-teal-dark dark:text-tango-amber"
                  >
                    <PlayCircle className="h-4 w-4" />
                    {lang === "vi"
                      ? "Xem video ngắn ôn bài"
                      : "Watch Recap Video"}
                  </a>
                )}
              </div>
            ))}
          </div>

          {/* 30-Second Student Post-Class Feedback */}
          <form
            hidden={!attendanceLogs.length}
            onSubmit={handleFeedbackSubmit}
            className="space-y-3 rounded-2xl border border-tango-rose/25 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-tango-surface"
          >
            <h3 className="text-sm font-bold text-tango-ink dark:text-white">
              {lang === "vi"
                ? "Đánh giá nhanh buổi học gần nhất (30 giây)"
                : "30-Second Post-Class Feedback"}
            </h3>

            {/* Star Rating */}
            <div className="flex items-center justify-center gap-2 py-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  onClick={() => setRating(star)}
                  className="transition active:scale-90"
                >
                  <Star
                    className={`h-7 w-7 ${
                      star <= rating
                        ? "fill-tango-amber text-tango-amber"
                        : "text-slate-300 dark:text-slate-700"
                    }`}
                  />
                </button>
              ))}
            </div>

            {/* Pace Selector */}
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              {[
                { id: "too_slow", vi: "Hơi chậm", en: "Too slow" },
                { id: "just_right", vi: "Vừa vặn", en: "Just right" },
                { id: "too_fast", vi: "Hơi nhanh", en: "Too fast" },
              ].map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() =>
                    setPace(p.id as "too_slow" | "just_right" | "too_fast")
                  }
                  className={`rounded-xl py-1.5 font-semibold ${
                    pace === p.id
                      ? "bg-tango-teal text-white"
                      : "bg-tango-ivory text-slate-600 dark:bg-tango-obsidian dark:text-slate-400"
                  }`}
                >
                  {lang === "vi" ? p.vi : p.en}
                </button>
              ))}
            </div>

            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                lang === "vi"
                  ? "Góp ý riêng cho giáo viên hoặc bài nhạc bạn yêu thích..."
                  : "Private note for teachers or favorite tanda..."
              }
              className="w-full rounded-xl border border-slate-200 bg-tango-ivory px-3 py-2 text-xs dark:border-slate-700 dark:bg-tango-obsidian"
            />

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-tango-rose py-2.5 text-xs font-bold text-white shadow-tango-glow"
            >
              {fbSent ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  {lang === "vi"
                    ? "Cảm ơn bạn! Đánh giá đã được gửi."
                    : "Thank you! Feedback submitted."}
                </>
              ) : lang === "vi" ? (
                "Gửi đánh giá buổi học"
              ) : (
                "Submit Feedback"
              )}
            </button>

            {studentFeedbacks.length > 0 && (
              <p className="text-center text-[11px] text-emerald-600 dark:text-emerald-400">
                {lang === "vi"
                  ? `Bạn đã gửi ${studentFeedbacks.length} đánh giá. Cảm ơn bạn giúp Ta.Tango tốt hơn mỗi tuần!`
                  : `You've sent ${studentFeedbacks.length} feedback(s). Thank you for helping Ta.Tango grow!`}
              </p>
            )}
          </form>
        </>
      )}
    </div>
  );
}
