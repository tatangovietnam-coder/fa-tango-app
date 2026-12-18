import { useState } from "react";
import { useApp } from "@/context/AppContext";
import { day, stamp } from "@/lib/display";

export default function GuestReport() {
  const { vi, pairs, linkGuest, members, payments, attendanceLogs } = useApp();
  const [note, tell] = useState(""),
    [busy, wait] = useState(false);
  const visits = pairs.filter(
    (p) => p.guest && p.partnerAt && p.status === "approved",
  );
  // Group only verified accounts. Treat phone-based counts as estimates, never link on a phone match.
  const seen = new Map<string, number>();
  const refs = new Map<string, number>();
  for (const p of visits) {
    const id = p.linkedUser || p.guestPhone?.replace(/^\+84/, "0") || p.id;
    seen.set(id, Math.min(seen.get(id) ?? Infinity, Date.parse(p.partnerAt!)));
    const ref = p.buyer + " · " + p.buyerCode;
    refs.set(ref, (refs.get(ref) || 0) + 1);
  }
  const verified = [...seen].filter(([id]) =>
    visits.some((p) => p.linkedUser === id),
  );
  const returns = verified.filter(([id, first]) =>
    attendanceLogs.some(
      (a) =>
        a.userId === id && day(new Date(a.checkedInAt)) > day(new Date(first)),
    ),
  ).length;
  const converted = verified.filter(([id, first]) =>
    payments.some(
      (o) =>
        o.userId === id &&
        o.status === "approved" &&
        o.packageCode !== "COUPLE" &&
        o.amountVnd > 0 &&
        o.approvedAt &&
        Date.parse(o.approvedAt) > first,
    ),
  ).length;
  const ratio = (n: number) =>
    verified.length
      ? n +
        "/" +
        verified.length +
        " (" +
        Math.round((100 * n) / verified.length) +
        "%)"
      : "—";
  return (
    <section className="panel space-y-3">
      <h3>{vi ? "Khách mời Vé đôi" : "2 to Tango guests"}</h3>
      <p>
        {vi ? "Lượt khách" : "Guest visits"} <b>{visits.length}</b> ·{" "}
        {vi ? "Khách mới (ước tính)" : "First visits (est.)"} <b>{seen.size}</b>
      </p>
      <p className="muted">
        {vi
          ? "Ước tính theo tài khoản đã liên kết hoặc số điện thoại. Khách thiếu cả hai được tính riêng từng lượt."
          : "Estimated by linked account or phone. Visits without either are counted separately."}
      </p>
      <p>
        {vi ? "Khách đã liên kết" : "Linked guests"} <b>{verified.length}</b>
        <br />
        {vi ? "Quay lại vào buổi sau" : "Returned another day"}{" "}
        <b>{ratio(returns)}</b>
        <br />
        {vi
          ? "Mua gói cá nhân sau lần đến đầu"
          : "Purchased an individual pass after visiting"}{" "}
        <b>{ratio(converted)}</b>
      </p>
      {refs.size > 0 && (
        <details>
          <summary className="font-bold cursor-pointer">
            {vi ? "Người giới thiệu" : "Referrals"}
          </summary>
          {[...refs]
            .sort((a, b) => b[1] - a[1])
            .map(([name, count]) => (
              <p key={name}>
                {name} · {count}
              </p>
            ))}
        </details>
      )}
      {visits
        .filter((p) => p.claimant)
        .map((p) => {
          const user = members.find((m) => m.id === p.claimant);
          return (
            <div key={p.id} className="space-y-2 border-t pt-3">
              <b>{vi ? "Xác minh khách mời" : "Verify guest"}</b>
              <p>
                {p.partner} · {p.guestPhone || "—"} · {stamp(p.partnerAt!)}
              </p>
              <p>
                {vi ? "Người đặt" : "Booked by"} · {p.buyer} · {p.buyerCode}
              </p>
              <p>
                {vi ? "Tài khoản yêu cầu" : "Requested by"} · {user?.fullName} ·{" "}
                {user?.studentCode} · {user?.phone}
              </p>
              <p className="muted">
                {vi
                  ? "Đối chiếu trực tiếp với khách trước khi liên kết lịch sử."
                  : "Verify identity in person before linking this visit."}
              </p>
              <div className="flex flex-wrap gap-2">
                {[true, false].map((accept) => (
                  <button
                    key={String(accept)}
                    className={accept ? "primary" : "outlineBtn"}
                    disabled={busy || (accept && !user)}
                    onClick={async () => {
                      if (
                        accept &&
                        !confirm(
                          vi
                            ? "Đã xác minh đúng người và muốn liên kết buổi này?"
                            : "Identity verified and ready to link?",
                        )
                      )
                        return;
                      wait(true);
                      try {
                        await linkGuest(p.id, p.claimant!, accept);
                        tell(
                          accept
                            ? vi
                              ? "Đã liên kết lịch sử."
                              : "Visit linked."
                            : vi
                              ? "Đã từ chối và đổi mã."
                              : "Rejected and code rotated.",
                        );
                      } catch (e) {
                        tell((e as Error).message);
                      } finally {
                        wait(false);
                      }
                    }}
                  >
                    {accept
                      ? vi
                        ? "Xác minh và liên kết"
                        : "Verify and link"
                      : vi
                        ? "Từ chối"
                        : "Reject"}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      {note && <p role="status">{note}</p>}
    </section>
  );
}
