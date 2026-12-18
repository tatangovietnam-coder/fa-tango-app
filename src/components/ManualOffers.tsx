import { useState } from "react";
import { useApp } from "@/context/AppContext";
import type { ChangeKind } from "@/lib/types";
import { money, stamp } from "@/lib/display";

export default function ManualOffers() {
  const { members, passes, payments, adjustments, manualOffer, vi } = useApp();
  const [action, choose] = useState<ChangeKind>("discount"),
    [member, setMember] = useState(""),
    [target, setTarget] = useState(""),
    [busy, wait] = useState(false),
    [note, show] = useState("");
  const actions = {
    discount: vi ? "Giảm tiền đơn chờ (₫)" : "Discount pending order (₫)",
    bonus: vi ? "Tặng thêm buổi" : "Add visits",
    extend: vi ? "Gia hạn (ngày)" : "Extend (days)",
    gift: vi ? "Tặng một vé lẻ" : "Gift one visit",
  };
  const order = payments.find((p) => p.id === target),
    pass = passes.find((p) => p.id === target);
  const choices =
    action === "discount"
      ? payments
          .filter((o) => o.userId === member && o.status === "pending")
          .map((o) => ({
            id: o.id,
            label:
              (vi ? o.packageNameVi : o.packageNameEn) +
              " · " +
              money(o.amountVnd) +
              " · " +
              o.transferCode,
          }))
      : passes
          .filter(
            (p) =>
              p.userId === member &&
              !p.pairClass &&
              (action === "bonus"
                ? p.remainingCredits !== null && p.status !== "expired"
                : p.remainingCredits !== 0),
          )
          .map((p) => ({
            id: p.id,
            label:
              (vi ? p.nameVi : p.nameEn) +
              " · " +
              (p.remainingCredits ?? "∞") +
              " · " +
              (p.expiresAt || p.durationDays + "d") +
              " · " +
              p.id.slice(0, 6),
          }));
  return (
    <>
      <form
        className="panel space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const form = e.currentTarget,
            f = new FormData(form),
            quantity = action === "gift" ? 1 : Number(f.get("amount")),
            reason = String(f.get("reason")).trim();
          const expected = String(
            order?.amountVnd ??
              (action === "bonus"
                ? pass?.remainingCredits
                : (pass?.expiresAt ?? pass?.durationDays)) ??
              "",
          );
          if (reason.length < 3)
            return show(vi ? "Nhập lý do." : "Enter a reason.");
          if (
            !confirm(
              [
                members.find((m) => m.id === member)?.fullName,
                actions[action] + " · " + quantity,
                choices.find((p) => p.id === target)?.label,
                order
                  ? money(order.amountVnd) +
                    " → " +
                    money(order.amountVnd - quantity)
                  : "",
                reason,
              ]
                .filter(Boolean)
                .join("\n"),
            )
          )
            return;
          wait(true);
          show("");
          try {
            await manualOffer(
              crypto.randomUUID(),
              action,
              action === "gift" ? member : target,
              quantity,
              reason,
              expected,
            );
            form.reset();
            setMember("");
            setTarget("");
            show(vi ? "Đã ghi nhận ưu đãi." : "Saved.");
          } catch (err) {
            show((err as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        <h3>{vi ? "Ưu đãi thủ công" : "Manual offers"}</h3>
        <label>
          {vi ? "Học viên" : "Member"}
          <select
            className="field"
            required
            value={member}
            onChange={(e) => {
              setMember(e.target.value);
              setTarget("");
              show("");
            }}
          >
            <option value="">—</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} · {m.studentCode}
              </option>
            ))}
          </select>
        </label>
        <label>
          {vi ? "Ưu đãi" : "Offer"}
          <select
            className="field"
            value={action}
            onChange={(e) => {
              choose(e.target.value as ChangeKind);
              setTarget("");
              show("");
            }}
          >
            {Object.entries(actions).map(([v, k]) => (
              <option key={v} value={v}>
                {k}
              </option>
            ))}
          </select>
        </label>
        {action === "discount" && (
          <p className="muted">
            {vi
              ? "Chỉ giảm trước khi khách chuyển tiền. Nhắc khách mở lại VietQR sau khi giảm."
              : "Only before payment. Ask the buyer to reopen VietQR."}
          </p>
        )}
        {action !== "gift" && (
          <>
            <label>
              {vi ? "Chọn đơn hoặc thẻ" : "Order or pass"}
              <select
                className="field"
                required
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              >
                <option value="">
                  {member && !choices.length
                    ? vi
                      ? "Không có mục phù hợp"
                      : "None eligible"
                    : "—"}
                </option>
                {choices.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {actions[action]}
              <input
                key={action}
                required
                name="amount"
                type="number"
                min="1"
                max={
                  action === "discount"
                    ? (order?.amountVnd ?? 1) - 1
                    : action === "bonus"
                      ? 100
                      : 3650
                }
              />
            </label>
          </>
        )}
        <label>
          {vi ? "Lý do" : "Reason"}
          <input name="reason" minLength={3} maxLength={240} required />
        </label>
        <button className="primary w-full" disabled={busy}>
          {vi ? "Xác nhận ưu đãi" : "Apply offer"}
        </button>
        {note && <p role="status">{note}</p>}
      </form>
      <h3>{vi ? "Lịch sử ưu đãi gần đây" : "Recent adjustments"}</h3>
      {adjustments.map((j) => (
        <article className="panel" key={j.id}>
          <b>
            {j.fullName} · {j.studentCode}
          </b>
          <p>
            {actions[j.action]} · {j.amount}
            {j.beforeValue && " (" + j.beforeValue + " → " + j.afterValue + ")"}
          </p>
          <p>{j.reason}</p>
          <p className="muted">
            {j.actorName} · {stamp(j.createdAt)}
          </p>
        </article>
      ))}
    </>
  );
}
