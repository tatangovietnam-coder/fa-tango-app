"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  QrCode,
  UserCheck,
  Zap,
} from "lucide-react";
import { CheckInResult, useApp } from "@/context/AppContext";
import { DEMO_STUDENT } from "@/lib/seedData";

export default function TeacherScanner() {
  const {
    lang,
    classes,
    attendanceLogs,
    checkInByQr,
    counterSaleAndCheckIn,
    studioSettings,
  } = useApp();

  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id || "");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<CheckInResult | null>(null);
  const [counterQr, setCounterQr] = useState<{
    name: string;
    type: "FIRST80" | "WALKIN";
  } | null>(null);
  const [manualInput, setManualInput] = useState("");
  const scannerRef = useRef<{ stop: () => Promise<void> } | null>(null);

  const stopCamera = async () => {
    try {
      if (scannerRef.current) {
        await scannerRef.current.stop();
        scannerRef.current = null;
      }
    } catch {
      // Ignore cleanup errors
    } finally {
      setCameraActive(false);
    }
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    setCameraActive(true);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const html5Qr = new Html5Qrcode("fa-tango-qr-reader");
      scannerRef.current = html5Qr;
      await html5Qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          const res = checkInByQr(decodedText, selectedClassId, "qr");
          setLastResult(res);
          void stopCamera();
        },
        () => {}
      );
    } catch {
      setCameraActive(false);
      setCameraError(
        lang === "vi"
          ? "Không mở được camera (cần HTTPS hoặc cấp quyền camera). Bạn vẫn có thể test bằng nút Quét mẫu bên dưới!"
          : "Camera unavailable (requires HTTPS/permission). Use the instant Demo Scan buttons below!"
      );
    }
  };

  const handleSimulatedScan = (code: string) => {
    const res = checkInByQr(code, selectedClassId, "qr");
    setLastResult(res);
    setCounterQr(null);
  };

  const handleCounterComplete = () => {
    if (!counterQr) return;
    counterSaleAndCheckIn(counterQr.name, counterQr.type, selectedClassId);
    setLastResult({
      ok: true,
      studentName: counterQr.name,
      studentCode: "COUNTER",
      messageVi: `✓ Đã thu vé tại quầy (${counterQr.type === "FIRST80" ? "80k First-Time" : "130k Walk-In"}) & điểm danh xong!`,
      messageEn: `✓ Counter ticket (${counterQr.type === "FIRST80" ? "80k First-Time" : "130k Walk-In"}) collected & checked in!`,
    });
    setCounterQr(null);
  };

  return (
    <div className="space-y-4">
      {/* Select Active Session */}
      <div className="rounded-2xl border border-tango-teal/20 bg-white p-3.5 dark:border-slate-800 dark:bg-tango-surface">
        <label className="text-[11px] font-bold uppercase tracking-wider text-tango-teal dark:text-tango-amber">
          {lang === "vi" ? "Buổi học đang điểm danh" : "Active Check-in Session"}
        </label>
        <select
          value={selectedClassId}
          onChange={(e) => setSelectedClassId(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-tango-ivory px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-tango-obsidian"
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {lang === "vi" ? c.titleVi : c.titleEn} ({c.timeRange})
            </option>
          ))}
        </select>
      </div>

      {/* Camera Box */}
      <div className="rounded-3xl border border-tango-teal/20 bg-white p-4 text-center shadow-sm dark:border-slate-800 dark:bg-tango-surface">
        <div
          id="fa-tango-qr-reader"
          className={`mx-auto overflow-hidden rounded-2xl bg-tango-obsidian ${
            cameraActive ? "h-60 w-full" : "hidden"
          }`}
        />

        {!cameraActive && (
          <div className="py-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-tango-teal/10 text-tango-teal">
              <Camera className="h-7 w-7" />
            </div>
            <h3 className="mt-2 text-sm font-bold text-tango-ink dark:text-white">
              {lang === "vi" ? "Máy quét QR Tiếp tân / Giáo viên" : "Reception / Teacher QR Scanner"}
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {lang === "vi"
                ? "Tự động trừ buổi hoặc kích hoạt hạn thẻ ngay ở lần quét đầu tiên."
                : "Auto-deducts credit or activates validity on 1st scan."}
            </p>
          </div>
        )}

        {cameraError && (
          <p className="mt-2 rounded-xl bg-tango-orange/15 px-3 py-2 text-[11px] font-medium text-tango-orange">
            {cameraError}
          </p>
        )}

        <div className="mt-3 flex gap-2">
          {!cameraActive ? (
            <button
              onClick={startCamera}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-tango-teal py-2.5 text-xs font-bold text-white shadow-tango-soft transition active:scale-95"
            >
              <Camera className="h-4 w-4" />
              {lang === "vi" ? "Mở Camera Quét QR" : "Start Camera Scanner"}
            </button>
          ) : (
            <button
              onClick={() => void stopCamera()}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-tango-rose py-2.5 text-xs font-bold text-white"
            >
              <CameraOff className="h-4 w-4" />
              {lang === "vi" ? "Tắt Camera" : "Stop Camera"}
            </button>
          )}
        </div>

        {/* Instant Demo Simulation Buttons */}
        <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {lang === "vi" ? "Hoặc bấm test quét nhanh:" : "Or test instant simulated scan:"}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => handleSimulatedScan(DEMO_STUDENT.qrToken)}
              className="flex items-center justify-center gap-1 rounded-xl bg-emerald-500/15 py-2 text-[11px] font-bold text-emerald-700 dark:text-emerald-300"
            >
              <QrCode className="h-3.5 w-3.5" />
              {lang === "vi" ? "Quét Minh Anh (Có gói)" : "Scan Minh Anh (Pass)"}
            </button>
            <button
              onClick={() => handleSimulatedScan("GUEST-NEW")}
              className="flex items-center justify-center gap-1 rounded-xl bg-tango-rose/15 py-2 text-[11px] font-bold text-tango-rose"
            >
              <Zap className="h-3.5 w-3.5" />
              {lang === "vi" ? "Quét Khách mới (0 gói)" : "Scan Newcomer (No Pass)"}
            </button>
          </div>
        </div>
      </div>

      {/* Scan Result Feedback Banner */}
      {lastResult && (
        <div
          className={`rounded-2xl border p-4 ${
            lastResult.ok
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-tango-rose/40 bg-tango-rose/10"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {lastResult.ok ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-tango-rose" />
            )}
            <div className="flex-1 text-xs">
              <p className="font-bold text-tango-ink dark:text-white">
                {lastResult.studentName} ({lastResult.studentCode})
              </p>
              <p className="mt-0.5 text-slate-700 dark:text-slate-200">
                {lang === "vi" ? lastResult.messageVi : lastResult.messageEn}
              </p>

              {/* Quick Counter Sale (First-Time 80k / Walk-In 130k) */}
              {lastResult.needsCounterSale && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    onClick={() =>
                      setCounterQr({ name: lastResult.studentName, type: "FIRST80" })
                    }
                    className="rounded-xl bg-tango-orange py-2 text-[11px] font-bold text-white"
                  >
                    First-Time · 80k
                  </button>
                  <button
                    onClick={() =>
                      setCounterQr({ name: lastResult.studentName, type: "WALKIN" })
                    }
                    className="rounded-xl bg-tango-teal py-2 text-[11px] font-bold text-white"
                  >
                    Walk-In · 130k
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Instant Desk VietQR for Counter Sale */}
          {counterQr && (
            <div className="mt-3 flex flex-col items-center rounded-2xl bg-white p-3 text-center">
              <p className="text-xs font-bold text-tango-teal-dark">
                {counterQr.type === "FIRST80" ? "First-Time Pass · 80,000₫" : "Walk-In Pass · 130,000₫"}
              </p>
              <img
                src={`https://img.vietqr.io/image/${studioSettings.bankId}-${studioSettings.bankAccountNo}-compact2.png?amount=${counterQr.type === "FIRST80" ? 80000 : 130000}&addInfo=${encodeURIComponent(`FATANGO ${counterQr.type}`)}&accountName=${encodeURIComponent(studioSettings.bankAccountName)}`}
                alt="Counter VietQR"
                className="my-2 h-44 w-44 object-contain"
              />
              <button
                onClick={handleCounterComplete}
                className="w-full rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white"
              >
                ✓ {lang === "vi" ? "Đã nhận tiền & Cho vào sàn" : "Paid & Check In Now"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Manual Backup Check-in */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!manualInput.trim()) return;
          setLastResult(checkInByQr(manualInput, selectedClassId, "manual"));
          setManualInput("");
        }}
        className="flex gap-2"
      >
        <input
          value={manualInput}
          onChange={(e) => setManualInput(e.target.value)}
          placeholder={
            lang === "vi"
              ? "Điểm danh thủ công: nhập mã HV (VD: FT-0128)"
              : "Manual check-in: enter student code (e.g. FT-0128)"
          }
          className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-tango-surface"
        />
        <button
          type="submit"
          className="rounded-xl bg-tango-teal/15 px-3 text-xs font-bold text-tango-teal-dark dark:text-tango-amber"
        >
          <UserCheck className="h-4 w-4" />
        </button>
      </form>

      {/* Today's Check-in Log */}
      <div className="rounded-2xl border border-tango-teal/15 bg-white p-4 dark:border-slate-800 dark:bg-tango-surface">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {lang === "vi" ? "Lịch sử điểm danh gần đây" : "Recent Check-ins"}
          </h4>
          <span className="rounded-full bg-tango-teal/10 px-2 py-0.5 text-[11px] font-bold text-tango-teal">
            {attendanceLogs.length}
          </span>
        </div>
        <div className="mt-2.5 space-y-2">
          {attendanceLogs.slice(0, 6).map((log) => (
            <div
              key={log.id}
              className="flex items-center justify-between rounded-xl bg-tango-ivory px-3 py-2 text-xs dark:bg-tango-obsidian"
            >
              <div>
                <p className="font-bold text-tango-ink dark:text-white">
                  {log.studentName}
                </p>
                <p className="text-[11px] text-slate-500">
                  {lang === "vi" ? log.noteVi : log.noteEn}
                </p>
              </div>
              <span className="text-[11px] font-semibold text-tango-teal dark:text-tango-amber">
                {log.checkedInAt}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
