import { intentOf } from "@/lib/advisor";
import { useState } from "react";
import { Send, ArrowRight } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { money } from "@/lib/display";
import Dialog from "./Dialog";
export default function AiConcierge() {
  const {
    vi,
    lang,
    role,
    hasUsedFirstTime,
    packages,
    studioSettings,

    requestPackageCheckout,
    setConciergeOpen,
  } = useApp();
  const plans = packages.filter(
    (p) =>
      p.isActive && (!p.oneTimeOnly || role !== "student" || !hasUsedFirstTime),
  );
  const [text, set] = useState(""),
    [busy, wait] = useState(false),
    [reply, answer] = useState(""),
    [id, pick] = useState(""),
    [local, offline] = useState(false);
  const selected = plans.find((p) => p.id === id);
  async function ask(input: string) {
    if (busy || !input.trim()) return;
    wait(true);
    set(input);
    answer("");
    pick("");
    const intent = intentOf(input),
      q = input.toLowerCase(),
      first = intent === "first" || /lần đầu|mới|first|new/.test(q);
    const weekly = /hằng tuần|hàng tuần|mỗi tuần|weekly|mỗi thứ|every wed/.test(
      q,
    );
    const count = weekly
      ? 4
      : Number(q.match(/(\d+)\s*(?:buổi|lần|times|sessions|x)/)?.[1] || 0);
    const category = first
      ? "first_time"
      : count >= 4
        ? "unlimited"
        : count === 3
          ? "session_pack"
          : count
            ? "single"
            : intent === "first"
              ? "first_time"
              : intent;
    const recommended =
      (/couple|vé đôi|2 to tango|đi đôi|bạn nhảy|partner|khách mời|guest/.test(
        q,
      )
        ? plans.find((p) => p.code === "COUPLE")
        : null) ??
      plans.find(
        (p) =>
          q.includes(p.code.toLowerCase()) ||
          q.includes((vi ? p.nameVi : p.nameEn).toLowerCase()),
      ) ??
      plans.find(
        (p) =>
          p.category === category &&
          (!/6 tháng|6 months/.test(q) || p.durationDays === 180),
      ) ??
      plans.find((p) => p.category === category) ??
      (first ? plans.find((p) => p.category === "single") : undefined);
    const summary = plans.map((p) => [
      p.code,
      p.nameVi,
      p.nameEn,
      p.priceVnd,
      p.durationDays,
      p.credits,
      p.freezeDaysAllowed,
      p.bestForVi,
      p.category,
    ]);
    const offers = vi
      ? "Vui lòng hỏi tiếp tân về ưu đãi hiện có."
      : "Ask reception about current offers.";
    try {
      const res = await fetch("/api/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lang,
          message: input,
          packagesSummary: JSON.stringify(summary),
          offers,
          venue: studioSettings.venueName,
        }),
        signal: AbortSignal.timeout(12000),
      });
      const data = await res.json();
      if (!data.reply) throw Error();
      offline(false);
      answer(data.reply);
      pick(plans.find((p) => p.code === data.code)?.id ?? "");
    } catch {
      offline(true);
      if (intent === "promo" || /khuyến|ưu đãi|giảm|promo|discount/.test(q))
        answer(offers || (vi ? "Chưa có ưu đãi." : "No offers."));
      else if (recommended) {
        const p = recommended;
        pick(p.id);
        if (p.code === "COUPLE") {
          answer(
            vi
              ? "Vé đôi cho một Leader và một Follower trong tối đã chọn. Bạn có thể nhập tên khách chưa có tài khoản. Sau khi thanh toán được xác nhận, mở Điểm danh để đưa QR cho tiếp tân."
              : "2 to Tango covers one Leader and one Follower on the chosen evening. Guests only need a name. Once payment is verified, show your shared QR to reception under Check in.",
          );
          return;
        }
        answer(
          (vi ? p.bestForVi : p.bestForEn) +
            ". " +
            (vi ? p.validityVi : p.validityEn) +
            ". " +
            (vi
              ? "Hạn gói tính từ buổi đầu tiên."
              : "Validity starts at first check-in.") +
            (p.category === "session_pack" || p.category === "unlimited"
              ? " " +
                (vi ? "Chi phí dự kiến " : "Estimated ") +
                money(p.effectiveRateVnd) +
                (vi
                  ? " mỗi buổi nếu dùng hết gói."
                  : " per visit with full use.")
              : ""),
        );
      } else if (intent === "venue" || /giờ|ở đâu|where|when|địa chỉ/.test(q))
        answer(
          studioSettings.venueName +
            (vi ? " · Thứ Tư" : " · Wednesdays") +
            " 20:00 – 23:00",
        );
      else
        answer(
          vi
            ? "Bạn có thể nhập “lần đầu”, “3 buổi/tháng” hoặc “hàng tuần” để tìm gói phù hợp."
            : "Try “first visit”, “3 sessions per month” or “weekly”.",
        );
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog
      title={vi ? "Gói nào của bạn?" : "Find your pass"}
      close={() => setConciergeOpen(false)}
    >
      <p>
        {vi
          ? "Bạn muốn đi nhảy bao nhiêu buổi mỗi tháng?"
          : "How often would you like to dance?"}
      </p>
      <div className="my-4 flex flex-wrap gap-2">
        {(vi
          ? [
              "Tôi muốn thử lần đầu",
              "Tôi đi gần như mỗi thứ Tư",
              "Tôi thường xuyên đi công tác",
              "Tôi đi cùng bạn nhảy",
              "Tôi muốn hỏi thêm",
            ]
          : [
              "First visit",
              "Most Wednesdays",
              "I travel often",
              "With a partner",
              "Ask a question",
            ]
        ).map((label, i) => (
          <button
            className="offerline"
            key={label}
            disabled={busy}
            onClick={() => {
              if (i === 4) {
                document
                  .querySelector<HTMLInputElement>("dialog input")
                  ?.focus();
                return;
              }
              const p =
                plans.find(
                  (p) => p.code === ["FIRST80", "UNL3M", "PACK20", "COUPLE"][i],
                ) ?? (i === 0 ? plans.find((p) => p.code === "WALKIN") : null);
              offline(false);
              set("");
              pick(p?.id ?? "");
              answer(
                p
                  ? vi
                    ? p.bestForVi
                    : p.bestForEn
                  : vi
                    ? "Gói này hiện chưa mở bán."
                    : "This pass is unavailable.",
              );
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="my-4 whitespace-pre-line" role="status">
        {busy ? "…" : reply}
        {local && reply && (
          <p className="muted mt-2">
            {vi
              ? "Gợi ý theo bảng giá hiện tại"
              : "Automatic suggestion from current pricing"}
          </p>
        )}
      </div>
      {selected && (
        <div className="panel mb-4">
          <h3>
            {vi ? selected.nameVi : selected.nameEn} ·{" "}
            {money(selected.priceVnd)}
          </h3>
          {(!role || role === "student") && (
            <button
              className="accent mt-3 flex items-center gap-2 font-bold"
              onClick={() => requestPackageCheckout(selected.id)}
            >
              {vi ? "Đăng ký gói này" : "Get this pass"}{" "}
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      )}
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(text);
        }}
      >
        <input
          maxLength={500}
          value={text}
          onChange={(e) => set(e.target.value)}
          placeholder={vi ? "Nhập câu hỏi của bạn…" : "Ask about passes…"}
        />
        <button
          className="primary"
          disabled={busy || !text.trim()}
          aria-label="Gửi / Send"
        >
          <Send size={18} />
        </button>
      </form>
    </Dialog>
  );
}
