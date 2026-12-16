"use client";

import React, { useState } from "react";
import { BookOpen, CheckCircle2, ClipboardCheck, Video } from "lucide-react";
import { useApp } from "@/context/AppContext";

export default function TeacherRecapEvaluate({
  mode,
}: {
  mode: "recap" | "evaluate";
}) {
  const {
    lang,
    members,
    currentUser,
    classes,
    classRecaps,
    addClassRecap,
    addTeacherEvaluation,
  } = useApp();

  // Recap form state
  const [classId, setClassId] = useState(classes[0]?.id || "");
  const [summaryVi, setSummaryVi] = useState("");
  const [pointsText, setPointsText] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [recapSaved, setRecapSaved] = useState(false);

  const [userId, choose] = useState("");
  // Evaluation form state (5 Tango skills)
  const [skills, setSkills] = useState({
    posture: 8,
    embrace: 9,
    walk: 8,
    musicality: 8,
    connection: 9,
  });
  const [noteVi, setNoteVi] = useState("");
  const [evalSaved, setEvalSaved] = useState(false);

  if (mode === "recap") {
    const handlePublishRecap = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!summaryVi.trim()) return;
      const cls = classes.find((c) => c.id === classId) || classes[0];
      const pts = pointsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      if (
        !cls ||
        !(await addClassRecap({
          classId: cls.id,
          classTitleVi: cls.titleVi,
          classTitleEn: cls.titleEn,
          teacherName: cls.teacherName,
          summaryVi: summaryVi.trim(),
          summaryEn: summaryVi.trim(),
          keyPointsVi: pts.length ? pts : ["Giữ trục vững và lắng nghe nhạc"],
          keyPointsEn: pts.length
            ? pts
            : ["Keep a grounded axis and listen to the music"],
          videoUrl: videoUrl.trim(),
        }))
      )
        return;
      setSummaryVi("");
      setPointsText("");
      setVideoUrl("");
      setRecapSaved(true);
      setTimeout(() => setRecapSaved(false), 2000);
    };

    return (
      <div className="space-y-4">
        <form
          onSubmit={handlePublishRecap}
          className="space-y-3 rounded-2xl border border-tango-teal/20 bg-white p-4 dark:border-slate-800 dark:bg-tango-surface"
        >
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-tango-ink dark:text-white">
            <BookOpen className="h-4 w-4 text-tango-teal" />
            {lang === "vi"
              ? "Đăng bài ôn tập (Class Recap)"
              : "Publish Class Recap"}
          </h3>
          <select
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-tango-ivory px-3 py-2 text-xs dark:border-slate-700 dark:bg-tango-obsidian"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.dayLabelVi} · {lang === "vi" ? c.titleVi : c.titleEn}
              </option>
            ))}
          </select>
          <textarea
            rows={2}
            value={summaryVi}
            onChange={(e) => setSummaryVi(e.target.value)}
            placeholder={
              lang === "vi"
                ? "Tóm tắt nội dung buổi học hôm nay..."
                : "Short summary of today's session..."
            }
            className="w-full rounded-xl border border-slate-200 bg-tango-ivory px-3 py-2 text-xs dark:border-slate-700 dark:bg-tango-obsidian"
          />
          <textarea
            rows={3}
            value={pointsText}
            onChange={(e) => setPointsText(e.target.value)}
            placeholder={
              lang === "vi"
                ? "3 ý kỹ thuật chính (mỗi ý 1 dòng)..."
                : "3 key technical points (1 per line)..."
            }
            className="w-full rounded-xl border border-slate-200 bg-tango-ivory px-3 py-2 text-xs dark:border-slate-700 dark:bg-tango-obsidian"
          />
          <div className="relative">
            <Video className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="Link video ôn bài (YouTube / Drive / TikTok)"
              className="w-full rounded-xl border border-slate-200 bg-tango-ivory py-2 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-tango-obsidian"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-tango-teal py-2.5 text-xs font-bold text-white"
          >
            {recapSaved
              ? lang === "vi"
                ? "✓ Đã gửi bài ôn tập tới học viên!"
                : "✓ Recap published to students!"
              : lang === "vi"
                ? "Đăng Class Recap ngay"
                : "Publish Class Recap"}
          </button>
        </form>

        <div className="space-y-2">
          {classRecaps.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-tango-teal/15 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-tango-surface"
            >
              <p className="font-bold text-tango-teal dark:text-tango-amber">
                {r.date} · {lang === "vi" ? r.classTitleVi : r.classTitleEn}
              </p>
              <p className="mt-1 text-slate-600 dark:text-slate-300">
                {lang === "vi" ? r.summaryVi : r.summaryEn}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // EVALUATE 5 TANGO SKILLS
  const skillLabels = [
    { key: "posture", vi: "Tư thế (Posture)", en: "Posture" },
    { key: "embrace", vi: "Khung ôm (Embrace)", en: "Embrace" },
    { key: "walk", vi: "Bước đi (Walk)", en: "Walk" },
    { key: "musicality", vi: "Cảm nhạc (Musicality)", en: "Musicality" },
    { key: "connection", vi: "Kết nối (Connection)", en: "Connection" },
  ] as const;

  const handleSaveEval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !(await addTeacherEvaluation({
        userId,
        teacherName: currentUser!.fullName,
        ...skills,
        noteVi:
          noteVi.trim() ||
          "Tiến bộ rõ rệt về độ mềm mại và lắng nghe bạn nhảy! Tiếp tục phát huy nhé.",
        noteEn:
          noteVi.trim() ||
          "Noticeable progress in softness and partner listening! Keep it up.",
      }))
    )
      return;
    setNoteVi("");
    setEvalSaved(true);
    setTimeout(() => setEvalSaved(false), 2000);
  };

  return (
    <form
      onSubmit={handleSaveEval}
      className="space-y-3 rounded-2xl border border-tango-teal/20 bg-white p-4 dark:border-slate-800 dark:bg-tango-surface"
    >
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 text-sm font-bold text-tango-ink dark:text-white">
          <ClipboardCheck className="h-4 w-4 text-tango-rose" />
          {lang === "vi"
            ? "Nhận xét 5 kỹ năng Tango"
            : "5-Skill Tango Evaluation"}
        </h3>
        <select
          className="field"
          required
          value={userId}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Chọn học viên / Student</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.fullName} · {m.studentCode}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2.5 pt-1">
        {skillLabels.map((s) => (
          <div key={s.key}>
            <div className="flex justify-between text-xs font-semibold">
              <span>{lang === "vi" ? s.vi : s.en}</span>
              <span className="font-extrabold text-tango-rose">
                {skills[s.key]} / 10
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={skills[s.key]}
              onChange={(e) =>
                setSkills((prev) => ({
                  ...prev,
                  [s.key]: Number(e.target.value),
                }))
              }
              className="mt-1 w-full accent-tango-teal"
            />
          </div>
        ))}
      </div>

      <textarea
        rows={3}
        value={noteVi}
        onChange={(e) => setNoteVi(e.target.value)}
        placeholder={
          lang === "vi"
            ? "Lời khen & gợi ý luyện tập cá nhân hóa gửi học viên..."
            : "Personal encouragement & practice tip for the student..."
        }
        className="w-full rounded-xl border border-slate-200 bg-tango-ivory px-3 py-2 text-xs dark:border-slate-700 dark:bg-tango-obsidian"
      />

      <button
        type="submit"
        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-tango-rose py-2.5 text-xs font-bold text-white shadow-tango-glow"
      >
        {evalSaved ? (
          <>
            <CheckCircle2 className="h-4 w-4" />
            {lang === "vi"
              ? "Đã cập nhật vào Hành trình của học viên!"
              : "Saved to Student's Tango Journey!"}
          </>
        ) : lang === "vi" ? (
          "Gửi nhận xét cho học viên"
        ) : (
          "Send Evaluation to Student"
        )}
      </button>
    </form>
  );
}
