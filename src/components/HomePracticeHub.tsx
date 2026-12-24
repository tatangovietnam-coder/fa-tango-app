"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarCheck,
  ExternalLink,
  Heart,
  ListMusic,
  Music2,
  Play,
  Send,
  Sparkles,
  Timer,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { supabase as db } from "@/lib/supabase";

const METRONOME_URL =
  "https://muse.ai/s/metronome-tango-xgxj6xrxlxujxvsmg/Kj4ufLyV4kWKYZa_pz7j665_SlliwS8NLlKgexYLwCI";
const SPOTIFY_URL =
  "https://open.spotify.com/playlist/3SDH1l4gEjHOGjyuitLNNI?si=a09b7ed7b222425d";
const SPOTIFY_EMBED_URL =
  "https://open.spotify.com/embed/playlist/3SDH1l4gEjHOGjyuitLNNI?utm_source=generator";

type RequestKind = "music" | "technique";

interface PracticeRequest {
  id: string;
  kind: RequestKind;
  title: string;
  note: string;
  link?: string | null;
  author: string;
  votes: number;
  scheduled?: boolean;
  createdAt: string;
}

const VOTED_STORAGE_KEY = "tatango.practice_wishlist.voted.v1";
const FALLBACK_STORAGE_KEY = "tatango.practice_wishlist.v1";

const SEED_REQUESTS: PracticeRequest[] = [
  {
    id: "req-1",
    kind: "technique",
    title: "Ocho Cortado & chuyển nhịp chậm (Pausa)",
    note: "Muốn luyện chuyển trọng tâm mượt hơn ở đoạn nhạc chậm của Di Sarli.",
    author: "Minh Anh",
    votes: 9,
    scheduled: true,
    createdAt: "Thứ Tư tuần này",
  },
  {
    id: "req-2",
    kind: "music",
    title: "Carlos Di Sarli — Bahía Blanca",
    note: "Tập bước đi (Walk) và dừng đúng câu nhạc.",
    author: "David Trần",
    votes: 7,
    createdAt: "Gần đây",
  },
  {
    id: "req-3",
    kind: "technique",
    title: "Giro / Molinete trong Close Embrace",
    note: "Giữ khung ôm ổn định khi xoay vòng trên sàn đông.",
    author: "Claire M.",
    votes: 5,
    createdAt: "Gần đây",
  },
];

function formatDateLabel(iso: string, vi: boolean) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(vi ? "vi-VN" : "en-GB", {
    day: "2-digit",
    month: "2-digit",
  });
}

export default function HomePracticeHub() {
  const { vi, currentUser, role } = useApp();
  const [showMetronome, setShowMetronome] = useState(false);
  const [requests, setRequests] = useState<PracticeRequest[]>(SEED_REQUESTS);
  const [votedIds, setVotedIds] = useState<string[]>([]);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [busy, setBusy] = useState(false);

  const [kind, setKind] = useState<RequestKind>("technique");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [link, setLink] = useState("");
  const [filter, setFilter] = useState<"all" | RequestKind>("all");
  const [sentNotice, setSentNotice] = useState(false);

  // Load voted IDs from localStorage
  useEffect(() => {
    try {
      const vRaw = localStorage.getItem(VOTED_STORAGE_KEY);
      if (vRaw) {
        const parsed = JSON.parse(vRaw);
        if (Array.isArray(parsed)) setVotedIds(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  const saveVotedIds = (next: string[]) => {
    setVotedIds(next);
    try {
      localStorage.setItem(VOTED_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  // Load live Wishlist from Supabase (graceful fallback to localStorage if table not created yet)
  const loadRequests = useCallback(async () => {
    if (db) {
      const { data, error } = await db
        .from("practice_requests")
        .select("*")
        .order("scheduled", { ascending: false })
        .order("votes", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(50);

      if (!error && data) {
        setCloudSynced(true);
        setRequests(
          data.map((row) => ({
            id: row.id,
            kind: row.kind as RequestKind,
            title: row.title,
            note: row.note || "",
            link: row.link,
            author: row.author_name || "Ta.Tango",
            votes: row.votes ?? 0,
            scheduled: Boolean(row.scheduled),
            createdAt: formatDateLabel(row.created_at, vi),
          })),
        );
        return;
      }
    }

    // Fallback to localStorage if Supabase table isn't migrated yet
    try {
      const raw = localStorage.getItem(FALLBACK_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) setRequests(parsed);
      }
    } catch {
      // ignore
    }
  }, [vi]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    const authorName =
      currentUser?.fullName || (vi ? "Học viên Ta.Tango" : "Ta.Tango Dancer");

    try {
      if (db && cloudSynced) {
        const { data, error } = await db.rpc("tt_add_practice_request", {
          p_kind: kind,
          p_title: title.trim(),
          p_note: note.trim(),
          p_link: link.trim() || null,
          p_author_name: authorName,
        });
        if (!error && data?.id) {
          saveVotedIds([...votedIds, data.id]);
          await loadRequests();
          setTitle("");
          setNote("");
          setLink("");
          setSentNotice(true);
          setTimeout(() => setSentNotice(false), 2500);
          return;
        }
      }

      // Local fallback
      const localItem: PracticeRequest = {
        id: `req-${Date.now()}`,
        kind,
        title: title.trim(),
        note: note.trim(),
        link: link.trim() || undefined,
        author: authorName,
        votes: 1,
        scheduled: false,
        createdAt: vi ? "Vừa xong" : "Just now",
      };
      const next = [localItem, ...requests];
      setRequests(next);
      saveVotedIds([...votedIds, localItem.id]);
      try {
        localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      setTitle("");
      setNote("");
      setLink("");
      setSentNotice(true);
      setTimeout(() => setSentNotice(false), 2500);
    } finally {
      setBusy(false);
    }
  };

  const toggleVote = async (id: string) => {
    const already = votedIds.includes(id);
    const delta = already ? -1 : 1;
    const nextVoted = already
      ? votedIds.filter((x) => x !== id)
      : [...votedIds, id];
    saveVotedIds(nextVoted);

    // Optimistic UI update
    const nextList = requests.map((r) =>
      r.id === id ? { ...r, votes: Math.max(0, r.votes + delta) } : r,
    );
    setRequests(nextList);

    if (db && cloudSynced) {
      await db.rpc("tt_vote_practice_request", { p_id: id, p_delta: delta });
      await loadRequests();
    } else {
      try {
        localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(nextList));
      } catch {
        // ignore
      }
    }
  };

  const toggleScheduled = async (id: string, current: boolean) => {
    const nextScheduled = !current;
    const nextList = requests.map((r) =>
      r.id === id ? { ...r, scheduled: nextScheduled } : r,
    );
    setRequests(nextList);

    if (db && cloudSynced) {
      await db.rpc("tt_schedule_practice_request", {
        p_id: id,
        p_scheduled: nextScheduled,
      });
      await loadRequests();
    } else {
      try {
        localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(nextList));
      } catch {
        // ignore
      }
    }
  };

  const visibleRequests = [...requests]
    .filter((r) => filter === "all" || r.kind === filter)
    .sort(
      (a, b) =>
        Number(Boolean(b.scheduled)) - Number(Boolean(a.scheduled)) ||
        b.votes - a.votes,
    );

  const isStaff = role === "teacher" || role === "admin";

  return (
    <section id="practice" className="mt-10 space-y-5 scroll-mt-6">
      <div className="planHead">
        <div>
          <h2 className="display">
            {vi ? "Luyện tập tại nhà · Ta.Tango" : "Home Practice · Ta.Tango"}
          </h2>
          <p className="muted mt-1">
            {vi
              ? "Công cụ luyện nhịp Metronome, nhạc Practice Exercises & góc đề xuất bài tập cho các buổi tới."
              : "Tango Metronome, Practice Exercises playlist & community requests for upcoming sessions."}
          </p>
        </div>
      </div>

      {/* 1. METRONOME + SPOTIFY PRACTICE GRID */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Card A: Tango Metronome */}
        <article className="panel flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="seal">
                <Timer size={20} />
              </span>
              <div>
                <h3 className="text-base font-bold">
                  {vi ? "Tango Metronome tại nhà" : "Tango Home Metronome"}
                </h3>
                <p className="muted text-xs">
                  {vi
                    ? "Luyện giữ nhịp (Compás), bước đi & chuyển trọng tâm đều đặn mỗi ngày."
                    : "Train your Compás, walk timing & steady weight transfers at home."}
                </p>
              </div>
            </div>

            {showMetronome && (
              <div className="overflow-hidden rounded-xl border border-[var(--line)] bg-black">
                <iframe
                  src={METRONOME_URL}
                  title="Tango Metronome"
                  className="h-[340px] w-full"
                  allow="autoplay; fullscreen"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              className="primary flex-1"
              onClick={() => setShowMetronome((prev) => !prev)}
            >
              <Play size={16} />
              {showMetronome
                ? vi
                  ? "Thu gọn Metronome"
                  : "Hide Metronome"
                : vi
                  ? "Mở Metronome tại đây"
                  : "Open Metronome Here"}
            </button>
            <a
              href={METRONOME_URL}
              target="_blank"
              rel="noreferrer"
              className="outlineBtn"
            >
              <ExternalLink size={15} />
              {vi ? "Toàn màn hình" : "Full screen"}
            </a>
          </div>
        </article>

        {/* Card B: Spotify Practice Exercises Playlist */}
        <article className="panel flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="seal">
                <ListMusic size={20} />
              </span>
              <div>
                <h3 className="text-base font-bold">
                  {vi
                    ? "Nhạc Practice Exercises (Spotify)"
                    : "Practice Exercises (Spotify)"}
                </h3>
                <p className="muted text-xs">
                  {vi
                    ? "Danh sách nhạc tuyển chọn của Ta.Tango để luyện bước & cảm nhạc ở nhà."
                    : "Curated Ta.Tango playlist for solo drills, walking & musicality practice."}
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-[var(--line)]">
              <iframe
                src={SPOTIFY_EMBED_URL}
                title="Ta.Tango Practice Exercises Spotify Playlist"
                width="100%"
                height="240"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
                className="block w-full"
              />
            </div>
          </div>

          <a
            href={SPOTIFY_URL}
            target="_blank"
            rel="noreferrer"
            className="outlineBtn w-full"
          >
            <Music2 size={16} />
            {vi ? "Mở Playlist trên Spotify" : "Open Playlist in Spotify"}
            <ExternalLink size={14} />
          </a>
        </article>
      </div>

      {/* 2. COMMUNITY INTERACTION: MUSIC & TECHNIQUE WISHLIST */}
      <article className="panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="seal">
              <Sparkles size={20} />
            </span>
            <div>
              <h3 className="text-base font-bold">
                {vi
                  ? "Đề xuất Bản nhạc & Kỹ thuật cho các buổi tới"
                  : "Request a Song or Technique for Upcoming Sessions"}
              </h3>
              <p className="muted text-xs">
                {vi
                  ? "Bạn muốn tập bài nhạc nào hoặc kỹ thuật nào vào tối Thứ Tư tới? Gửi yêu cầu & thả tim ủng hộ nhé!"
                  : "Want to practice a specific song or technique next Wednesday? Submit a request & vote!"}
              </p>
            </div>
          </div>
          <div className="filters">
            {(
              [
                { id: "all", vi: "Tất cả", en: "All" },
                { id: "technique", vi: "Kỹ thuật", en: "Technique" },
                { id: "music", vi: "Bản nhạc", en: "Music" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
              >
                {vi ? f.vi : f.en}
              </button>
            ))}
          </div>
        </div>

        {/* Request Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-xl border border-[var(--line)] p-4"
        >
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setKind("technique")}
              className={kind === "technique" ? "primary" : "outlineBtn"}
            >
              💃 {vi ? "Kỹ thuật muốn tập" : "Technique"}
            </button>
            <button
              type="button"
              onClick={() => setKind("music")}
              className={kind === "music" ? "primary" : "outlineBtn"}
            >
              🎵 {vi ? "Bản nhạc / Tanda" : "Song / Tanda"}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                kind === "music"
                  ? vi
                    ? "Tên bản nhạc / Dàn nhạc (VD: Pugliese — Gallo Ciego)"
                    : "Song / Orchestra (e.g. Pugliese — Gallo Ciego)"
                  : vi
                    ? "Kỹ thuật muốn tập (VD: Boleo, Sacada, Musicality...)"
                    : "Technique to practice (e.g. Boleo, Sacada, Musicality...)"
              }
              className="field w-full"
            />
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                vi
                  ? "Ghi chú thêm (VD: khó đoạn chuyển nhịp, muốn tập cùng bạn nhảy...)"
                  : "Optional note (e.g. phrasing transition, lead/follow detail...)"
              }
              className="field w-full"
            />
          </div>

          {kind === "music" && (
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder={
                vi
                  ? "Link Spotify / YouTube bài nhạc (không bắt buộc)"
                  : "Spotify / YouTube link (optional)"
              }
              className="field w-full"
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            {sentNotice ? (
              <p role="status" className="offerline">
                ✓{" "}
                {vi
                  ? "Đã gửi đề xuất! Giáo viên & mọi người đều thấy và có thể thả tim."
                  : "Request posted! Teachers and dancers can now vote for it."}
              </p>
            ) : (
              <span className="muted text-xs">
                {cloudSynced
                  ? vi
                    ? "● Đang đồng bộ trực tiếp với cộng đồng Ta.Tango."
                    : "● Live synced with the Ta.Tango community."
                  : vi
                    ? "Mục có nhiều lượt tim nhất sẽ được ưu tiên cho buổi Wednesday Practilonga tới."
                    : "Top-voted requests are prioritized for upcoming Wednesday Practilongas."}
              </span>
            )}
            <button type="submit" disabled={busy} className="primary">
              <Send size={15} />
              {busy ? "…" : vi ? "Gửi đề xuất" : "Post Request"}
            </button>
          </div>
        </form>

        {/* Community Wishlist Items */}
        <div className="space-y-2.5">
          {visibleRequests.map((req) => {
            const voted = votedIds.includes(req.id);
            return (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-4 py-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="offerline !px-2 !py-0.5 !text-xs">
                      {req.kind === "music"
                        ? vi
                          ? "🎵 Bản nhạc"
                          : "🎵 Music"
                        : vi
                          ? "💃 Kỹ thuật"
                          : "💃 Technique"}
                    </span>
                    {req.scheduled && (
                      <span className="offerline !px-2 !py-0.5 !text-xs">
                        <CalendarCheck size={12} className="mr-1 inline" />
                        {vi ? "Đã lên lịch Thứ Tư tới" : "Scheduled Next Wed"}
                      </span>
                    )}
                    <strong className="text-sm">{req.title}</strong>
                  </div>
                  {req.note && <p className="muted text-xs">{req.note}</p>}
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="muted">
                      {req.author} · {req.createdAt}
                    </span>
                    {req.link && (
                      <a
                        href={req.link}
                        target="_blank"
                        rel="noreferrer"
                        className="accent font-semibold underline"
                      >
                        {vi ? "Nghe thử" : "Listen"} ↗
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isStaff && (
                    <button
                      type="button"
                      onClick={() => void toggleScheduled(req.id, Boolean(req.scheduled))}
                      className="outlineBtn !px-3 !py-1.5 !text-xs"
                    >
                      <CalendarCheck size={14} />
                      {req.scheduled
                        ? vi
                          ? "Bỏ lịch"
                          : "Unschedule"
                        : vi
                          ? "Chọn cho T4"
                          : "Pick for Wed"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void toggleVote(req.id)}
                    className={
                      (voted ? "primary" : "outlineBtn") +
                      " !px-3 !py-1.5 !text-xs"
                    }
                  >
                    <Heart size={14} fill={voted ? "currentColor" : "none"} />
                    {req.votes}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </article>
    </section>
  );
}
