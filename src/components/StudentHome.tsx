import { MyTickets, ClaimVisit } from "./PairTickets";
import { useState } from "react";
import { SelfCheckin } from "./ClassCheckin";
import { QRCodeSVG } from "qrcode.react";
import { useApp } from "@/context/AppContext";
import { money, status, stamp } from "@/lib/display";
import { Receipt, PairInfo } from "./PackagesPayment";
export default function StudentHome() {
  const {
    currentUser: u,
    vi,
    userPasses,
    payments,
    attendanceLogs,
    requestFreeze,
    setActiveTab,
  } = useApp();
  const [receipt, open] = useState("");
  if (!u) return null;
  return (
    <div className="space-y-4">
      <h2 className="display">{vi ? "Điểm danh" : "Check in"}</h2>
      <SelfCheckin />
      <MyTickets />
      <div className="panel flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="display">{u.fullName}</h2>
          <p className="accent my-2 font-bold">{u.studentCode}</p>
          <p>
            {vi ? "Đã tham gia" : "Attended"} · {attendanceLogs.length}{" "}
            {vi ? "buổi" : "sessions"}
          </p>
        </div>
        <QRCodeSVG marginSize={3} value={u.qrToken} size={158} />
      </div>
      <h3 className="text-lg font-bold">{vi ? "Gói của tôi" : "My passes"}</h3>
      {!userPasses.length && (
        <button className="outlineBtn" onClick={() => setActiveTab("home")}>
          {vi ? "Chọn gói tập" : "Browse passes"}
        </button>
      )}
      {userPasses.map((p) => (
        <div key={p.id} className="panel space-y-2">
          <h3>{vi ? p.nameVi : p.nameEn}</h3>
          {p.pairRole && (
            <b>
              {vi ? "Vai trò" : "Role"} · {p.pairRole}
            </b>
          )}
          <p className="accent">
            {status(p.status, vi)} ·{" "}
            {p.remainingCredits === null
              ? vi
                ? "Không giới hạn"
                : "Unlimited"
              : p.remainingCredits +
                " / " +
                p.totalCredits +
                (vi ? " buổi còn lại" : " remaining")}
          </p>
          <p className="muted">
            {p.startsAt
              ? p.startsAt + " → " + p.expiresAt
              : p.durationDays +
                (vi
                  ? " ngày kể từ buổi đầu tiên"
                  : " days from your first visit")}
          </p>
          {p.status === "frozen" && (
            <p>
              {vi ? "Dùng lại từ " : "Resumes "}
              {p.freezeEnd}
            </p>
          )}
          {p.freezeDaysAllowed > 0 &&
            !p.freezeUsed &&
            p.status === "active" && (
              <button
                className="outlineBtn"
                onClick={() => {
                  if (confirm(vi ? "Bắt đầu bảo lưu ngay?" : "Freeze now?"))
                    void requestFreeze(p.id);
                }}
              >
                {vi ? "Bảo lưu" : "Freeze"} · {p.freezeDaysAllowed}{" "}
                {vi ? "ngày" : "days"}
              </button>
            )}
        </div>
      ))}
      <section className="panel">
        <h3>{vi ? "Lịch sử giao dịch" : "Orders"}</h3>
        {!payments.length && (
          <p className="muted">
            {vi ? "Bạn chưa tạo đơn nào." : "No orders yet."}
          </p>
        )}
        {payments.map((o) => (
          <div key={o.id}>
            <hr />
            <p>
              {vi ? o.packageNameVi : o.packageNameEn} ·{" "}
              <b>{money(o.amountVnd)}</b>
            </p>
            <p className="muted">
              {stamp(o.createdAt)} · {o.transferCode}
            </p>
            <PairInfo order={o} />
            <p className="accent">{status(o.status, vi)}</p>
            {o.status === "pending" && (
              <button className="underline" onClick={() => open(o.id)}>
                {vi ? "Mở mã thanh toán" : "Open QR"}
              </button>
            )}
          </div>
        ))}
      </section>
      <section className="panel">
        <h3>{vi ? "Lịch sử điểm danh" : "Attendance"}</h3>
        {!attendanceLogs.length && (
          <p className="muted">
            {vi ? "Chưa có buổi tham gia." : "No attendance yet."}
          </p>
        )}
        {attendanceLogs.map((a) => (
          <div key={a.id}>
            <hr />
            {vi ? a.classTitleVi : a.classTitleEn}
            <p className="muted">
              {stamp(a.checkedInAt)} · {vi ? a.noteVi : a.noteEn}
            </p>
          </div>
        ))}
      </section>
      <ClaimVisit />
      {receipt && <Receipt id={receipt} close={() => open("")} />}
    </div>
  );
}
