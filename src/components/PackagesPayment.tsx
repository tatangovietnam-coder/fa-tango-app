import { useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  ScanLine,
  UsersRound,
  Sparkles,
  Ticket,
  Layers,
  Infinity as Unlimited,
  Star,
  Clock3,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import type { PackagePlan } from "@/lib/types";
import { money, status, stamp } from "@/lib/display";
import Dialog from "./Dialog";
import { CampaignStrip } from "./Campaigns";
import HomePracticeHub from "./HomePracticeHub";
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
    p.code === "COUPLE"
      ? UsersRound
      : first || p.category === "single"
        ? Ticket
        : unlimited
          ? Unlimited
          : Layers;
  const pending = payments.find(
    (o) => o.packageId === p.id && o.status === "pending",
  );
  return (
    <article
      data-plan={p.code}
      className={"plan " + (p.isPopular ? "popular" : "")}
    >
      <div className="flex items-center gap-3">
        <span className="seal">
          <Icon size={22} />
        </span>
        <h3>{name(p, vi)}</h3>
      </div>
      {(p.isPopular || p.badgeVi || p.badgeEn) && (
        <span className="ribbon">
          <Star size={13} fill="currentColor" />
          {(vi ? p.badgeVi : p.badgeEn) ||
            p.badgeVi ||
            p.badgeEn ||
            (vi ? "Phổ biến nhất" : "Most popular")}
        </span>
      )}
      <div className="price">
        {money(p.priceVnd)}{" "}
        {first && single > p.priceVnd && <s>{money(single)}</s>}
      </div>
      <p className="muted flex items-center gap-2">
        <Clock3 size={16} />
        {p.code === "COUPLE"
          ? vi
            ? "Vé đôi cùng một tối"
            : "Two people, same evening"
          : unlimited
            ? vi
              ? "Mỗi thứ Tư"
              : "Every Wednesday"
            : p.credits + (vi ? " buổi" : " visits")}{" "}
        · {p.durationDays} {vi ? "ngày" : "days"}
      </p>
      <p className="muted flex items-start gap-2">
        <Check size={16} className="mt-0.5 shrink-0" />
        {p.code === "COUPLE"
          ? vi
            ? "Leader + Follower · Có thể mời khách chưa có tài khoản"
            : "Leader + Follower · Guests welcome without an account"
          : first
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
export function PairInfo({
  order: o,
}: {
  order: import("@/lib/types").PaymentRecord;
}) {
  const { vi, pairs } = useApp();
  const pair = pairs.find((p) => p.id === o.id);
  return (
    <>
      {(pair || o.partnerCode) && (
        <p>
          {pair?.guest
            ? vi
              ? "Khách mời"
              : "Guest"
            : vi
              ? "Bạn nhảy"
              : "Partner"}{" "}
          ·{" "}
          {pair?.partner ||
            o.partnerCode ||
            (vi ? "Đã chọn thành viên" : "Member selected")}{" "}
          · {o.pairRole === "leader" ? "Follower" : "Leader"}
          <br />
          {o.pairTime && stamp(o.pairTime)}
        </p>
      )}
      {!!o.discount && (
        <p className="muted">
          {vi ? "Đã giảm" : "Discount"} · {money(o.discount)}
        </p>
      )}
    </>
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
          <PairInfo order={o} />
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
                  ? "Gói sẽ xuất hiện trong Điểm danh sau khi đối soát. Nếu đã chuyển, vui lòng không chuyển lại."
                  : "Your pass appears in Check in after verification. Do not pay twice."}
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
  const { vi, payments, submitPayment, classes, orderCouple, orderGuest } =
    useApp();
  const [id, setId] = useState(
    payments.find((o) => o.packageId === p.id && o.status === "pending")?.id,
  );
  const [guest, setGuest] = useState(false),
    [guestName, setGuestName] = useState(""),
    [guestPhone, setGuestPhone] = useState(""),
    [partner, setPartner] = useState(""),
    [session, select] = useState(""),
    [side, choose] = useState("leader"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (id) return <Receipt id={id} close={close} />;
  const pair = p.code === "COUPLE";
  const evenings = classes.filter(
    (c) =>
      c.classType === "practilonga" &&
      c.creditCost === 1 &&
      new Date(c.endTime).getTime() > Date.now(),
  );
  return (
    <Dialog title={vi ? "Đăng ký gói" : "Get pass"} close={close}>
      <div className="space-y-4">
        <div className="flex justify-between gap-3 font-bold">
          <p>{name(p, vi)}</p>
          <p>{money(p.priceVnd)}</p>
        </div>
        {pair ? (
          <div className="space-y-2">
            <p>
              {vi
                ? "Một lần thanh toán cho hai người. Khách mời không cần tài khoản."
                : "Pay once for both of you. Your partner can join as a guest without an account."}
            </p>
            <label>
              {vi ? "Chọn tối tham gia" : "Select evening"}
              <select
                className="field"
                value={session}
                onChange={(e) => select(e.target.value)}
              >
                <option value="">
                  {evenings.length
                    ? vi
                      ? "Chọn lịch"
                      : "Choose a date"
                    : vi
                      ? "Chưa có lịch"
                      : "No dates available"}
                </option>
                {evenings.map((c) => (
                  <option key={c.id} value={c.id}>
                    {stamp(c.startTime)} · {vi ? c.titleVi : c.titleEn}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {vi ? "Vai trò của bạn" : "Your role"}
              <select
                className="field"
                value={side}
                onChange={(e) => choose(e.target.value)}
              >
                <option value="leader">Leader</option>
                <option value="follower">Follower</option>
              </select>
            </label>
            <div>
              <p className="mb-2 font-bold">
                {vi ? "Bạn nhảy" : "Partner"} ·{" "}
                {side === "leader" ? "Follower" : "Leader"}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[false, true].map((isGuest) => (
                  <button
                    key={String(isGuest)}
                    aria-pressed={guest === isGuest}
                    className={
                      guest === isGuest
                        ? "primary !px-2 !transition-none"
                        : "outlineBtn !px-2 !transition-none"
                    }
                    onClick={() => {
                      setGuest(isGuest);
                      setError("");
                    }}
                  >
                    {isGuest
                      ? vi
                        ? "Khách mời"
                        : "Guest"
                      : vi
                        ? "Có tài khoản"
                        : "Member"}
                  </button>
                ))}
              </div>
            </div>
            {guest ? (
              <>
                <label>
                  {vi ? "Họ tên khách mời" : "Guest name"}
                  <input
                    required
                    autoComplete="off"
                    maxLength={120}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                  />
                </label>
                <label>
                  {vi ? "Số điện thoại (không bắt buộc)" : "Phone (optional)"}
                  <input
                    type="tel"
                    autoComplete="off"
                    maxLength={22}
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                  />
                </label>
                <p className="muted">
                  {vi
                    ? "Nhận QR ở mục Điểm danh sau khi duyệt. Có thể đến khác giờ."
                    : "After payment verification, open Check in and show your shared QR at reception. You can arrive separately."}
                </p>
              </>
            ) : (
              <>
                <label>
                  {vi
                    ? "Mã TT hoặc số điện thoại của bạn nhảy"
                    : "Partner’s TT code or phone"}
                  <input
                    placeholder="TT-…"
                    value={partner}
                    onChange={(e) => setPartner(e.target.value.toUpperCase())}
                  />
                </label>
                <p className="muted">
                  {vi
                    ? "Bạn nhảy mở Điểm danh để xem mã TT. Kiểm tra kỹ trước khi tạo đơn."
                    : "Find the TT code in Check in. Verify before ordering."}
                </p>
              </>
            )}
          </div>
        ) : (
          <>
            <p>
              {vi ? p.validityVi : p.validityEn} ·{" "}
              {vi
                ? "Tính từ buổi điểm danh đầu tiên."
                : "Starts at first check-in."}
            </p>
            <p className="muted">{vi ? p.bestForVi : p.bestForEn}</p>
          </>
        )}
        <div className="flex justify-between text-base font-bold">
          {vi ? "Tổng thanh toán" : "Total"}
          <span>{money(p.priceVnd)}</span>
        </div>
        {error && (
          <p role="alert" className="accent">
            {error}
          </p>
        )}
        <button
          disabled={
            busy ||
            (pair &&
              (!session ||
                (guest ? guestName.trim().length < 2 : !partner.trim())))
          }
          className="primary w-full"
          onClick={async () => {
            setBusy(true);
            try {
              setId(
                pair
                  ? guest
                    ? await orderGuest(
                        guestName.trim(),
                        guestPhone.trim(),
                        session,
                        side,
                      )
                    : await orderCouple(partner.trim(), session, side)
                  : await submitPayment(p.id, ""),
              );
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
    role,
    setActiveTab,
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
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const plan = active.find((p) => p.id === selected);
  return (
    <>
      {role && (
        <button
          className="quickCheck"
          onClick={() => setActiveTab(role === "student" ? "mypass" : "scan")}
        >
          <span>
            {vi ? "Điểm danh" : "Check in"}
            <small>
              {role === "student"
                ? vi
                  ? "Quét mã lớp hoặc mở thẻ của bạn"
                  : "Scan the class QR or show your pass"
                : vi
                  ? "Hiện QR lớp · Quét thẻ · Nhập mã"
                  : "Display class QR · Scan or enter a code"}
            </small>
          </span>
          <ScanLine size={32} />
        </button>
      )}
      <CampaignStrip slot="hero" />
      <div className="agenda">
        <b>Wednesday Practilonga</b>
        <span>20:00 – 23:00 · {studioSettings.venueName}</span>
      </div>
      <button className="pickPass" onClick={() => setConciergeOpen(true)}>
        <Sparkles size={19} />
        {vi ? "Gói nào của bạn?" : "Find your pass"}
        <ArrowRight className="ml-auto" size={19} />
      </button>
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
        <div className="plans highlights">
          {plans.slice(0, 2).map((p) => (
            <Plan key={p.id} p={p} />
          ))}
        </div>
        <div id="offers">
          <CampaignStrip slot="partner" />
        </div>
        <div className="plans">
          {plans.slice(2).map((p) => (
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
      <HomePracticeHub />
      {plan && <Checkout key={plan.id} plan={plan} close={() => pick(null)} />}
    </>
  );
}
