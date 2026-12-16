import { useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  CalendarDays,
  MapPin,
  Gift,
  UsersRound,
  Sparkles,
  Ticket,
  Layers,
  Infinity as Unlimited,
  Star,
  Clock3,
  Tag,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import type { PackagePlan, PromotionOffer } from "@/lib/types";
import { eligible, money, status } from "@/lib/display";
import Dialog from "./Dialog";
const order = [
  "FIRST80",
  "PACK10",
  "UNL3M",
  "WALKIN",
  "PACK15",
  "PACK20",
  "UNL6M",
];
const rank = (code: string) =>
  order.includes(code) ? order.indexOf(code) : order.length;
const name = (p: PackagePlan, vi: boolean) => (vi ? p.nameVi : p.nameEn);
function CopyCode({ code }: { code: string }) {
  const [copied, set] = useState(false);
  return (
    <button
      className="coupon"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          set(true);
          setTimeout(() => set(false), 1800);
        } catch {
          window.prompt("Copy", code);
        }
      }}
    >
      {code}
      {copied ? <Check size={15} /> : <Copy size={15} />}
    </button>
  );
}
function Offer({ promo: v }: { promo: PromotionOffer }) {
  const { vi } = useApp(),
    gift = v.code === "TANGOBDAY",
    friend = v.code === "BRINGFRIEND",
    Icon = gift ? Gift : friend ? UsersRound : Tag;
  return (
    <div className="ticket">
      <div className="seal">
        <Icon size={24} strokeWidth={1.7} />
      </div>
      <div className="flex-1">
        <strong>
          {gift
            ? vi
              ? "Quà sinh nhật"
              : "Birthday gift"
            : friend
              ? vi
                ? "Đi cùng bạn mới"
                : "Bring a friend"
              : vi
                ? v.titleVi
                : v.titleEn}
        </strong>
        <p>
          {gift
            ? vi
              ? "Tặng 1 buổi trong tháng sinh nhật"
              : "1 extra session in your birthday month"
            : friend
              ? vi
                ? "Giảm 50.000 ₫ cho gói từ 10 buổi"
                : "Save 50,000 ₫ on 10+ sessions"
              : (vi ? "Đến " : "Until ") + v.validUntil}
        </p>
      </div>
      <CopyCode code={v.code} />
    </div>
  );
}
function Plan({ p }: { p: PackagePlan }) {
  const {
    vi,
    role,
    hasUsedFirstTime,
    requestPackageCheckout,
    payments,
    packages,
  } = useApp();
  const used = role === "student" && p.oneTimeOnly && hasUsedFirstTime,
    first = p.category === "first_time",
    unlimited = p.credits === null;
  const single =
    packages.find(
      (plan) =>
        plan.isActive && plan.code === "WALKIN" && plan.category === "single",
    )?.priceVnd ?? 0;
  const Icon =
    first || p.category === "single" ? Ticket : unlimited ? Unlimited : Layers;
  const pending = payments.find(
    (o) => o.packageId === p.id && o.status === "pending",
  );
  return (
    <article className={"plan " + (p.isPopular ? "popular" : "")}>
      <div className="flex items-center gap-3">
        <span className="seal">
          <Icon size={22} />
        </span>
        <h3>{name(p, vi)}</h3>
      </div>
      {p.isPopular && (
        <span className="ribbon">
          <Star size={13} fill="currentColor" />
          {vi ? "Phổ biến nhất" : "Most popular"}
        </span>
      )}
      <div className="price">
        {money(p.priceVnd)}{" "}
        {first && single > p.priceVnd && <s>{money(single)}</s>}
      </div>
      <p className="muted flex items-center gap-2">
        <Clock3 size={16} />
        {unlimited
          ? vi
            ? "Mỗi thứ Tư"
            : "Every Wednesday"
          : p.credits + (vi ? " buổi" : " visits")}{" "}
        · {p.durationDays} {vi ? "ngày" : "days"}
      </p>
      <p className="muted flex items-start gap-2">
        <Check size={16} className="mt-0.5 shrink-0" />
        {first
          ? vi
            ? "Chỉ dành cho lần đầu"
            : "First visit only"
          : p.category === "single"
            ? vi
              ? p.bestForVi || "Vé lẻ"
              : p.bestForEn || "Single visit"
            : (unlimited ? "≈ " : "") +
              money(p.effectiveRateVnd) +
              (vi ? " / buổi" : " / session")}
      </p>
      <div className="mt-auto pt-5">
        {!role || role === "student" ? (
          <button
            className={"w-full " + (p.isPopular ? "primary" : "outlineBtn")}
            disabled={!!used}
            onClick={() => requestPackageCheckout(p.id)}
          >
            {used
              ? vi
                ? "Không còn áp dụng"
                : "Unavailable"
              : pending
                ? vi
                  ? "Mở đơn thanh toán"
                  : "View order"
                : vi
                  ? "Đăng ký ngay"
                  : "Get pass"}
            {!used && <ArrowRight size={16} />}
          </button>
        ) : (
          <p>{vi ? p.bestForVi : p.bestForEn}</p>
        )}
      </div>
    </article>
  );
}
export function Receipt({ id, close }: { id: string; close: () => void }) {
  const { vi, payments, refresh, setActiveTab } = useApp();
  const o = payments.find((o) => o.id === id);
  const [broken, setBroken] = useState(false);
  return (
    <Dialog title={vi ? "Thanh toán VietQR" : "VietQR payment"} close={close}>
      {!o ? (
        <button className="primary" onClick={refresh}>
          {vi ? "Tải lại đơn" : "Reload order"}
        </button>
      ) : (
        <div className="space-y-3 text-center">
          <h3 className="font-bold">
            {vi ? o.packageNameVi : o.packageNameEn}
          </h3>
          <p className="accent text-2xl font-bold">{money(o.amountVnd)}</p>
          <p className="offerline" role="status">
            {status(o.status, vi)}
            {o.promoCode ? " · " + o.promoCode : ""}
          </p>
          {o.status === "pending" && o.accountNo ? (
            <>
              {!broken && (
                <img
                  className="mx-auto w-52 rounded-lg"
                  onError={() => setBroken(true)}
                  alt="VietQR"
                  src={
                    "https://img.vietqr.io/image/" +
                    encodeURIComponent(o.bankId) +
                    "-" +
                    encodeURIComponent(o.accountNo) +
                    "-compact2.png?" +
                    new URLSearchParams({
                      amount: String(o.amountVnd),
                      addInfo: o.transferCode,
                      accountName: o.accountName,
                    })
                  }
                />
              )}
              <p>
                {o.bankId} · <b>{o.accountNo}</b>
                <br />
                {o.accountName}
              </p>
              <p className="muted">
                {vi
                  ? "Chuyển đúng số tiền và giữ nguyên nội dung"
                  : "Send the exact amount with this reference"}
              </p>
              <CopyCode code={o.transferCode} />
              <p className="muted">
                {vi
                  ? "Gói sẽ xuất hiện trong Thẻ QR sau khi đối soát. Nếu đã chuyển, vui lòng không chuyển lại."
                  : "Your pass appears in My QR after verification. Do not pay twice."}
              </p>
              <button className="outlineBtn w-full" onClick={refresh}>
                {vi ? "Kiểm tra trạng thái" : "Refresh status"}
              </button>
            </>
          ) : (
            <button
              className="primary w-full"
              onClick={() => {
                close();
                setActiveTab("mypass");
              }}
            >
              {vi ? "Xem thẻ của tôi" : "View my passes"}
            </button>
          )}
        </div>
      )}
    </Dialog>
  );
}
function Checkout({
  plan: p,
  close,
}: {
  plan: PackagePlan;
  close: () => void;
}) {
  const { vi, payments, submitPayment, promotions, currentUser } = useApp();
  const [id, setId] = useState(
    payments.find((o) => o.packageId === p.id && o.status === "pending")?.id,
  );
  const [code, setCode] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (id) return <Receipt id={id} close={close} />;
  const promo = promotions.find(
    (v) =>
      v.code === code.trim().toUpperCase() &&
      eligible(p, v, currentUser?.birthday),
  );
  const discount =
    promo?.discountType === "fixed_vnd"
      ? promo.discountValue
      : promo?.discountType === "percent"
        ? Math.round((p.priceVnd * promo.discountValue) / 100)
        : 0;
  return (
    <Dialog title={vi ? "Đăng ký gói" : "Get pass"} close={close}>
      <div className="space-y-4">
        <div className="flex justify-between gap-3 font-bold">
          <p>{name(p, vi)}</p>
          <p>{money(p.priceVnd)}</p>
        </div>
        <p>
          {vi ? p.validityVi : p.validityEn} ·{" "}
          {vi
            ? "Tính từ buổi điểm danh đầu tiên."
            : "Starts at first check-in."}
        </p>
        <p className="muted">{vi ? p.bestForVi : p.bestForEn}</p>
        <label>
          {vi ? "Mã khuyến mãi (nếu có)" : "Promo code (optional)"}
          <input
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError("");
            }}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          {promotions
            .filter((v) => eligible(p, v, currentUser?.birthday))
            .map((v) => (
              <button
                key={v.id}
                className="coupon"
                onClick={() => setCode(v.code)}
              >
                {v.code}
              </button>
            ))}
        </div>
        {code.trim() && !promo && (
          <p className="accent">
            {vi
              ? "Mã không áp dụng được cho gói hoặc ngày sinh này."
              : "This code is unavailable for this pass or birthday."}
          </p>
        )}
        {promo && <p>{vi ? promo.titleVi : promo.titleEn}</p>}
        <div className="flex justify-between text-base font-bold">
          {vi ? "Tổng thanh toán" : "Total"}
          <span>{money(p.priceVnd - discount)}</span>
        </div>
        {error && (
          <p role="alert" className="accent">
            {error}
          </p>
        )}
        <button
          disabled={busy || (!!code.trim() && !promo)}
          className="primary w-full"
          onClick={async () => {
            setBusy(true);
            try {
              setId(await submitPayment(p.id, code.trim()));
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy
            ? "…"
            : vi
              ? "Tạo đơn & lấy mã VietQR"
              : "Create order & get QR"}
        </button>
      </div>
    </Dialog>
  );
}
export default function PackagesPayment() {
  const {
    vi,
    studioSettings,
    packages,
    promotions,
    setConciergeOpen,
    selectedPackageIdForCheckout: selected,
    setSelectedPackageIdForCheckout: pick,
  } = useApp();
  const [filter, setFilter] = useState(0);
  const active = packages.filter((p) => p.isActive);
  const plans = active
    .filter(
      (p) =>
        !filter ||
        filter ===
          (p.category === "unlimited"
            ? 3
            : p.category === "session_pack"
              ? 2
              : 1),
    )
    .sort((a, b) => rank(a.code) - rank(b.code));
  const plan = active.find((p) => p.id === selected);
  return (
    <>
      <section className="hero">
        <div className="heroCopy">
          <div className="eyebrow">Wednesday Practilonga</div>
          <h1>
            {vi ? "Đêm Tango " : "Tango on "}
            <em>{vi ? "thứ Tư" : "Wednesdays"}</em>
          </h1>
          <div className="schedule">
            <span>
              <CalendarDays size={17} />
              {vi ? "Thứ Tư hằng tuần" : "Every Wednesday"} · 20:00 – 23:00
            </span>
            <span>
              <MapPin size={18} />
              {studioSettings.venueName}
            </span>
          </div>
          <button onClick={() => setConciergeOpen(true)}>
            <Sparkles size={19} />
            {vi ? "Tư vấn chọn gói với AI" : "Find a pass with AI"}
            <ArrowRight size={17} />
          </button>
        </div>
        <div
          className="danceFloor"
          role="img"
          aria-label={
            vi ? "Các cặp nhảy tại phòng tập Ta.Tango" : "Dancers at Ta.Tango"
          }
        />
      </section>
      <section id="offers" aria-label={vi ? "Khuyến mãi" : "Promotions"}>
        {promotions.map((v) => (
          <Offer promo={v} key={v.id} />
        ))}
      </section>
      <section id="plans">
        <div className="planHead">
          <h2 className="display">{vi ? "Gói tập Tango" : "Tango passes"}</h2>
          <div className="filters">
            {(vi
              ? ["Tất cả", "Vé lẻ", "Theo buổi", "Không giới hạn"]
              : ["All", "Single", "Bundles", "Unlimited"]
            ).map((s, i) => (
              <button
                key={s}
                aria-pressed={filter === i}
                onClick={() => setFilter(i)}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <div className="plans">
          {plans.map((p) => (
            <Plan key={p.id} p={p} />
          ))}
        </div>
        {!plans.length && (
          <p className="muted">
            {vi
              ? "Hiện chưa có gói trong nhóm này."
              : "No passes available in this category."}
          </p>
        )}
      </section>
      {plan && <Checkout key={plan.id} plan={plan} close={() => pick(null)} />}
    </>
  );
}
