import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ScanLine, QrCode, X } from "lucide-react";
import type { Html5Qrcode } from "html5-qrcode";
import { useApp } from "@/context/AppContext";
import { day } from "@/lib/display";

export function ClassCode({ id }: { id: string }) {
  const { vi, classCode } = useApp();
  const [open, setOpen] = useState(false),
    [value, setValue] = useState(""),
    [error, fail] = useState(""),
    [left, tick] = useState(0);
  const issue = useRef(classCode);
  issue.current = classCode;
  useEffect(() => {
    if (!open) return;
    let disposed = false,
      timer: number,
      until = 0;
    async function renew() {
      setValue("");
      fail("");
      try {
        const started = Date.now();
        const code = await issue.current(id);
        if (disposed) return;
        until = started + 90000;
        tick(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
        setValue("TATANGO/1/" + id + "/" + code);
        timer = window.setTimeout(renew, Math.max(1000, until - Date.now()));
      } catch (e) {
        if (!disposed) fail((e as Error).message);
      }
    }
    void renew();
    const clock = setInterval(
      () => tick(Math.max(0, Math.ceil((until - Date.now()) / 1000))),
      1000,
    );
    return () => {
      disposed = true;
      clearTimeout(timer);
      clearInterval(clock);
    };
  }, [open, id]);
  return (
    <>
      <button
        className="outlineBtn w-full"
        onClick={() => {
          setValue("");
          fail("");
          setOpen(!open);
        }}
      >
        <QrCode size={19} />
        {open
          ? vi
            ? "Đóng mã lớp"
            : "Hide code"
          : vi
            ? "Hiện QR cho học viên tự quét"
            : "Show class QR"}
      </button>
      {open && (
        <div className="text-center space-y-2">
          <p className="font-semibold">
            {vi ? "Điểm danh → Quét mã lớp" : "Check in → Scan class code"}
          </p>
          {error ? (
            <p role="alert" className="offerline">
              {error}
            </p>
          ) : value && left > 0 ? (
            <>
              <QRCodeSVG
                className="mx-auto w-full max-w-[340px] h-auto"
                marginSize={4}
                size={340}
                value={value}
              />
              <p className="muted">
                {vi ? "Đổi mã sau" : "New code in"} {left}s
              </p>
            </>
          ) : (
            <p>…</p>
          )}
        </div>
      )}
    </>
  );
}

export function SelfCheckin() {
  const { vi, classes, checkInByQr, attendanceLogs, userPasses } = useApp();
  const [active, start] = useState(false),
    [pending, setPending] = useState<{ id: string; token: string } | null>(
      null,
    ),
    [busy, wait] = useState(false),
    [result, show] = useState("");
  const latest = useRef(classes);
  latest.current = classes;
  const selected = classes.find((c) => c.id === pending?.id);
  const lock = useRef(false);
  useEffect(() => {
    if (!active) return;
    let done = false,
      reading = false,
      scanner: Html5Qrcode | undefined;
    async function launch() {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (done) return;
        scanner = new Html5Qrcode("tt-self-reader");
        await scanner.start(
          { facingMode: "environment" },
          { fps: 8 },
          (raw) => {
            if (done || reading) return;
            reading = true;
            start(false);
            const match = /^TATANGO\/1\/([0-9a-f-]{36})\/([0-9a-f-]{36})$/.exec(
              raw,
            );
            if (
              !match ||
              !latest.current.some(
                (c) =>
                  c.id === match[1] && day(new Date(c.startTime)) === day(),
              )
            ) {
              show(
                vi
                  ? "Hãy quét mã lớp hôm nay trên màn hình của nhân viên."
                  : "Scan today’s class code on the staff screen.",
              );
              return;
            }
            setPending({ id: match[1], token: match[2] });
          },
          () => {},
        );
        if (done && scanner.isScanning) await scanner.stop();
      } catch {
        if (!done) {
          start(false);
          show(
            vi
              ? "Không mở được camera. Hãy cấp quyền hoặc đưa thẻ QR cho nhân viên."
              : "Allow camera access or show your pass to staff.",
          );
        }
      }
    }
    void launch();
    return () => {
      done = true;
      if (scanner?.isScanning) void scanner.stop().catch(() => {});
    };
  }, [active, vi]);
  async function confirm() {
    if (!pending || lock.current) return;
    lock.current = true;
    wait(true);
    try {
      await checkInByQr(pending.token, pending.id, "self");
      show(
        vi
          ? "✓ Đã điểm danh. Xem số buổi còn lại bên dưới."
          : "✓ Checked in. See your pass below.",
      );
    } catch (e) {
      show((e as Error).message);
    } finally {
      setPending(null);
      wait(false);
      lock.current = false;
    }
  }
  return (
    <section className="panel space-y-3">
      <div
        id="tt-self-reader"
        className={active ? "overflow-hidden rounded-xl" : "hidden"}
      />
      {pending && selected ? (
        <>
          <h3>
            {vi ? selected.titleVi : selected.titleEn} · {selected.timeRange}
          </h3>
          {attendanceLogs.some((a) => a.classId === selected.id) ? (
            <p>{vi ? "Bạn đã điểm danh lớp này." : "Already checked in."}</p>
          ) : (
            <>
              <p className="muted">
                {userPasses.some((p) => p.pairClass === selected.id)
                  ? vi
                    ? "Chỉ ghi nhận phần Vé đôi của bạn. Khách đi cùng cần tiếp tân xác nhận riêng."
                    : "Only your seat is checked in. Reception confirms guests separately."
                  : vi
                    ? "Gói theo buổi sẽ trừ " +
                      selected.creditCost +
                      " lượt. Gói không giới hạn ghi nhận lần tham dự."
                    : "Session pass cost: " +
                      selected.creditCost +
                      ". Unlimited passes record a visit."}
              </p>
              <button
                className="primary w-full"
                disabled={busy}
                onClick={confirm}
              >
                {vi ? "Xác nhận điểm danh" : "Confirm check-in"}
              </button>
            </>
          )}
          <button
            className="outlineBtn w-full"
            disabled={busy}
            onClick={() => setPending(null)}
          >
            {vi ? "Đóng" : "Close"}
          </button>
        </>
      ) : (
        <button
          className="primary w-full"
          onClick={() => {
            show("");
            setPending(null);
            start(!active);
          }}
        >
          {active ? <X size={18} /> : <ScanLine size={18} />}
          {active
            ? vi
              ? "Tắt camera"
              : "Close camera"
            : vi
              ? "Quét mã lớp"
              : "Scan class code"}
        </button>
      )}
      <p className="muted text-sm" role="status">
        {result ||
          (vi
            ? "Quét QR tại lớp hoặc đưa thẻ bên dưới cho nhân viên."
            : "Scan the class code or show your pass to staff.")}
      </p>
    </section>
  );
}
