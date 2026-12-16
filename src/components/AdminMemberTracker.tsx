import StaffAccess from "./StaffAccess";
import { useState } from "react";
import { useApp } from "@/context/AppContext";
import { money, status, stamp } from "@/lib/display";
export default function AdminMemberTracker() {
  const { members, passes, attendanceLogs: logs, payments, vi } = useApp(),
    [search, set] = useState(""),
    [filter, select] = useState("");
  const paid = payments.filter((p) => p.status === "approved");
  const buyers = new Set(paid.map((p) => p.userId));
  const list = members.filter(
    (m) =>
      [m.fullName, m.email, m.phone, m.studentCode]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()) &&
      (!filter ||
        (filter === "paid" && buyers.has(m.id)) ||
        passes.some((p) => p.userId === m.id && p.packageId === filter)),
  );
  return (
    <div className="space-y-4">
      <h2 className="display">{vi ? "Quản lý học viên" : "Members"}</h2>
      <StaffAccess />
      <div className="panel grid grid-cols-3 gap-2 text-center text-sm">
        {[
          [buyers.size, vi ? "Người mua" : "Buyers"],
          [paid.length, vi ? "Gói đã bán" : "Passes sold"],
          [logs.length, vi ? "Lượt tham gia" : "Visits"],
        ].map(([n, s]) => (
          <div key={s}>
            <b className="accent block text-2xl">{n}</b>
            {s}
          </div>
        ))}
      </div>
      <input
        className="field"
        placeholder={
          vi
            ? "Tìm tên, mã, email hoặc số điện thoại"
            : "Search name, code, email or phone"
        }
        value={search}
        onChange={(e) => set(e.target.value)}
      />
      <select
        aria-label="Gói"
        className="field"
        value={filter}
        onChange={(e) => select(e.target.value)}
      >
        <option value="">{vi ? "Tất cả học viên" : "All members"}</option>
        <option value="paid">{vi ? "Đã mua gói" : "Customers"}</option>
        {Array.from(
          new Map(passes.map((p) => [p.packageId, vi ? p.nameVi : p.nameEn])),
        ).map(([id, n]) => (
          <option key={id} value={id}>
            {n}
          </option>
        ))}
      </select>
      <p className="muted">
        {list.length} {vi ? "học viên" : "members"}
      </p>
      {list.map((m) => {
        const history = logs.filter((a) => a.userId === m.id),
          owned = passes.filter((p) => p.userId === m.id),
          used = owned.filter(
            (p) => p.status === "active" || p.status === "pending_activation",
          );
        return (
          <details className="panel" key={m.id}>
            <summary>
              <b>{m.fullName}</b> · {m.studentCode}
              <p className="accent mt-2">
                {owned.map((p) => (vi ? p.nameVi : p.nameEn)).join(" · ") ||
                  (vi ? "Chưa có gói" : "No pass")}
              </p>
              <p>
                {used
                  .map(
                    (p) =>
                      (p.remainingCredits ?? "∞") +
                      " / " +
                      (p.totalCredits ?? "∞") +
                      " · " +
                      status(p.status, vi),
                  )
                  .join(" • ")}
              </p>
              <p className="muted">
                {history.length} {vi ? "buổi" : "visits"}{" "}
                {history.length ? " · " + stamp(history[0].checkedInAt) : ""}
              </p>
            </summary>
            <hr />
            {m.email} · {m.phone}
            {owned.map((p) => {
              const o = paid.find((o) => o.id === p.paymentId);
              return (
                <div key={p.id}>
                  <hr />
                  <h3>{vi ? p.nameVi : p.nameEn}</h3>
                  {o && (
                    <p>
                      {money(o.amountVnd)} ·{" "}
                      {stamp(o.approvedAt || o.createdAt)} · {o.transferCode}
                    </p>
                  )}
                  <p>
                    {status(p.status, vi)} · {vi ? "Còn " : "Remaining "}
                    {p.remainingCredits ?? "∞"} / {p.totalCredits ?? "∞"}
                  </p>
                  <p className="muted">
                    {p.startsAt && p.startsAt + " → " + p.expiresAt} ·{" "}
                    {history.filter((a) => a.passId === p.id).length}{" "}
                    {vi ? "lượt tham gia" : "visits"}
                  </p>
                </div>
              );
            })}
            <hr />
            <h3>{vi ? "Chi tiết điểm danh" : "Attendance"}</h3>
            {history.map((a) => (
              <div key={a.id} className="mt-3">
                <b>{vi ? a.classTitleVi : a.classTitleEn}</b>
                <p>
                  {stamp(a.checkedInAt)} ·{" "}
                  {a.method === "self"
                    ? vi
                      ? "Tự quét QR"
                      : "Self QR"
                    : a.method === "qr"
                      ? "QR"
                      : vi
                        ? "Thủ công"
                        : "Manual"}{" "}
                  · {a.teacher}
                </p>
                <p className="muted">
                  {vi ? a.noteVi : a.noteEn} ·{" "}
                  {
                    payments.find(
                      (o) =>
                        o.id ===
                        owned.find((p) => p.id === a.passId)?.paymentId,
                    )?.transferCode
                  }
                </p>
              </div>
            ))}
          </details>
        );
      })}
    </div>
  );
}
