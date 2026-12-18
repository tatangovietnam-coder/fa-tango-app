import { StaffTickets, pairPrefix } from "./PairTickets";
import { ClassCode } from "./ClassCheckin";
import { useEffect, useState, useRef } from "react";
import type { Html5Qrcode } from "html5-qrcode";
import { useApp } from "@/context/AppContext";
import { day, stamp } from "@/lib/display";
import { Camera } from "lucide-react";
export default function TeacherScanner() {
  const { vi, classes, checkInByQr, attendanceLogs, refresh } = useApp();
  const [selected, pick] = useState(""),
    [manual, setManual] = useState(""),
    [active, toggle] = useState(false),
    [busy, setBusy] = useState(false),
    [result, show] = useState("");
  const [ticket, open] = useState("");
  const lock = useRef(false);
  const today = classes.filter((c) => day(new Date(c.startTime)) === day());
  const id = today.find((c) => c.id === selected)?.id ?? today[0]?.id;
  async function check(code: string, via: string) {
    if (lock.current || !id) return;
    lock.current = true;
    toggle(false);
    setBusy(true);
    show("");
    try {
      if (code.trim().startsWith(pairPrefix)) {
        await refresh();
        open(code.trim().slice(pairPrefix.length));
        setManual("");
        return;
      }
      const name = await checkInByQr(code, id, via);
      show((vi ? "✓ Đã điểm danh · " : "✓ Checked in · ") + name);
      setManual("");
    } catch (e) {
      show((e as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!active || !id) return;
    let cancelled = false,
      scanner: Html5Qrcode | undefined;
    const start = async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        scanner = new Html5Qrcode("tatango-reader");
        await scanner.start(
          { facingMode: "environment" },
          { fps: 8 },
          (v) => {
            if (!cancelled) void check(v, "qr");
          },
          () => {},
        );
        if (cancelled && scanner.isScanning) await scanner.stop();
      } catch {
        if (!cancelled) {
          toggle(false);
          show(
            vi
              ? "Không mở được camera. Cần HTTPS và quyền camera, hoặc nhập mã học viên."
              : "Enable camera over HTTPS or enter a member code.",
          );
        }
      }
    };
    void start();
    return () => {
      cancelled = true;
      if (scanner?.isScanning) void scanner.stop().catch(() => {});
    };
  }, [active, id]);
  const logs = attendanceLogs.filter((a) => a.classId === id);
  return (
    <div className="space-y-4">
      <h2 className="display">{vi ? "Điểm danh" : "Attendance"}</h2>
      {id ? (
        <>
          <div className="panel space-y-4">
            <select
              className="field"
              aria-label="Lớp"
              value={id}
              disabled={active || busy}
              onChange={(e) => pick(e.target.value)}
            >
              {today.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.timeRange} · {vi ? c.titleVi : c.titleEn}
                </option>
              ))}
            </select>
            <ClassCode key={id} id={id} />
            <div id="tatango-reader" />
            <button
              className="primary w-full"
              disabled={busy}
              onClick={() => {
                show("");
                toggle(!active);
              }}
            >
              <Camera size={19} />
              {active
                ? vi
                  ? "Tắt camera"
                  : "Stop camera"
                : vi
                  ? "Quét mã QR"
                  : "Scan QR"}
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void check(manual, "manual");
              }}
            >
              <label>
                {vi ? "Hoặc nhập mã học viên" : "Or enter a member code"}
                <input
                  className="field"
                  required
                  placeholder="TT-…"
                  value={manual}
                  onChange={(e) => setManual(e.target.value)}
                />
              </label>
              <button
                className="outlineBtn mt-2 w-full"
                disabled={busy || active}
              >
                {vi ? "Điểm danh thủ công" : "Check in manually"}
              </button>
            </form>
            {result && (
              <p className="offerline" role="status">
                {result}
              </p>
            )}
          </div>
          <StaffTickets
            key={id}
            session={id}
            selected={ticket}
            open={(v) => {
              toggle(false);
              open(v);
            }}
            done={(msg) => {
              open("");
              show(msg);
            }}
          />
          <section className="panel">
            <h3>
              {vi ? "Đã điểm danh" : "Checked in"} · {logs.length}
            </h3>
            {logs.map((a) => (
              <div key={a.id}>
                <hr />
                {a.studentName} · {a.studentCode}
                <p className="muted">
                  {stamp(a.checkedInAt)} ·{" "}
                  {a.method === "self"
                    ? vi
                      ? "Tự quét QR"
                      : "Self QR"
                    : a.method}{" "}
                  · {vi ? a.noteVi : a.noteEn}
                </p>
              </div>
            ))}
          </section>
        </>
      ) : (
        <p>
          {vi
            ? "Hôm nay không có lớp trong lịch."
            : "No classes scheduled today."}
        </p>
      )}
    </div>
  );
}
