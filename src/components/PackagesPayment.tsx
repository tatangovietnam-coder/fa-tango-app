"use client";

import React, { useEffect, useState } from "react";
import {
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { PackagePlan } from "@/lib/types";

function formatVnd(amount: number) {
  return amount.toLocaleString("vi-VN") + "₫";
}

export default function PackagesPayment() {
  const {
    lang,
    currentUser,
    packages,
    promotions,
    hasUsedFirstTime,
    payments,
    submitPayment,
    studioSettings,
    setConciergeOpen,
    selectedPackageIdForCheckout,
    setSelectedPackageIdForCheckout,
    requestPackageCheckout,
  } = useApp();

  const [catTab, setCatTab] = useState<"all" | "unlimited" | "session_pack" | "trial">("all");
  const [checkoutPkg, setCheckoutPkg] = useState<PackagePlan | null>(null);
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | null>(null);
  const [bankRefInput, setBankRefInput] = useState("");
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [verifyBanner, setVerifyBanner] = useState<{ auto: boolean } | null>(null);

  // Inline AI Quick Recommendation state right on Home!
  const [inlineAiPick, setInlineAiPick] = useState<"first" | "weekly" | "busy" | null>(null);

  useEffect(() => {
    if (selectedPackageIdForCheckout && currentUser) {
      const found = packages.find((p) => p.id === selectedPackageIdForCheckout);
      if (found) setCheckoutPkg(found);
      setSelectedPackageIdForCheckout(null);
    }
  }, [selectedPackageIdForCheckout, currentUser, packages, setSelectedPackageIdForCheckout]);

  const activePackages = packages
    .filter((p) => p.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const visiblePackages = activePackages.filter((p) => {
    if (catTab === "all") return true;
    if (catTab === "trial") return p.category === "first_time" || p.category === "single";
    return p.category === catTab;
  });

  const matchedPromo = promotions.find(
    (pr) => pr.isActive && pr.code.toUpperCase() === (appliedPromoCode || "").toUpperCase()
  );

  const calcFinalAmount = (pkg: PackagePlan) => {
    if (!matchedPromo) return pkg.priceVnd;
    if (matchedPromo.discountType === "fixed_vnd") {
      return Math.max(0, pkg.priceVnd - matchedPromo.discountValue);
    }
    if (matchedPromo.discountType === "percent") {
      return Math.round(pkg.priceVnd * (1 - matchedPromo.discountValue / 100));
    }
    return pkg.priceVnd;
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1600);
  };

  const handleConfirmTransfer = () => {
    if (!checkoutPkg || !currentUser) return;
    const finalAmt = calcFinalAmount(checkoutPkg);
    const transferCode = `TATANGO ${currentUser.studentCode.replace("-", "")} ${checkoutPkg.code}`;
    const res = submitPayment(
      checkoutPkg,
      finalAmt,
      transferCode,
      matchedPromo?.code,
      bankRefInput
    );
    setVerifyBanner({ auto: res.autoVerified });
    setTimeout(() => {
      setVerifyBanner(null);
      setCheckoutPkg(null);
      setAppliedPromoCode(null);
      setPromoInput("");
      setBankRefInput("");
    }, 2200);
  };

  const getInlineAiRec = () => {
    if (!inlineAiPick) return null;
    if (inlineAiPick === "first") {
      const pkg = activePackages.find((p) => p.code === "FIRST80");
      return {
        pkg,
        text:
          lang === "vi"
            ? "Gợi ý tốt nhất: Vé Trải Nghiệm Lần Đầu chỉ 80,000đ (tiết kiệm 38.5% so với 130k, 1 lần/người)."
            : "Best pick: First-Time Pass at 80,000 VND (38.5% off walk-in, 1x per newcomer).",
      };
    }
    if (inlineAiPick === "weekly") {
      const pkg = activePackages.find((p) => p.code === "UNL3M");
      return {
        pkg,
        text:
          lang === "vi"
            ? "Đi đều mỗi Thứ Tư: Unlimited 3 Tháng (1,150k · ~88.5k/tối) chỉ hơn gói 10 buổi 100k nhưng nhảy không giới hạn (hòa vốn ngay buổi 9)!"
            : "Weekly dancer: 3-Month Unlimited (1,150k · ~88.5k/night) breaks even at 9 visits!",
      };
    }
    const pkg = activePackages.find((p) => p.code === "PACK15");
    return {
      pkg,
      text:
        lang === "vi"
          ? "Bận rộn / hay công tác: Gói 15 Buổi (1,500k · 100k/tối · hạn 6 tháng). Hạn dùng chỉ bắt đầu từ buổi đầu tiên bạn quét QR!"
          : "Busy / travel often: 15-Session Pass (1,500k · 100k/night · 6 months). Validity starts on your 1st QR scan!",
    };
  };

  const inlineRec = getInlineAiRec();

  return (
    <div className="space-y-4">
      {/* 1. HERO PROMOTIONS BANNER */}
      <section className="relative overflow-hidden rounded-3xl bg-tango-pass p-4 text-white shadow-tango-soft">
        <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-tango-orange/35 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-8 -left-8 h-28 w-28 rounded-full bg-tango-rose/35 blur-2xl" />

        <div className="relative">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-tango-amber">
            <Gift className="h-3 w-3" />
            {lang === "vi" ? "Ưu đãi Wednesday Practilonga · CECI" : "Wednesday Practilonga Promos · CECI"}
          </span>
          <h2 className="mt-2 text-lg font-extrabold leading-snug">
            {lang === "vi"
              ? "Trải nghiệm tối Thứ Tư chỉ 80,000đ · Tiết kiệm tới 38.5%"
              : "First Wednesday Night Only 80,000₫ · Save up to 38.5%"}
          </h2>
          <p className="mt-1 text-xs text-teal-100">
            {lang === "vi"
              ? "20:00 – 23:00 mỗi tối Thứ Tư · Hạn gói chỉ tính từ buổi đầu tiên bạn quét QR."
              : "8:00 – 11:00 PM every Wednesday · Validity starts only on your 1st QR check-in."}
          </p>

          {/* Active Promo Chips */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {promotions
              .filter((p) => p.isActive)
              .map((pr) => (
                <span
                  key={pr.id}
                  className="rounded-lg border border-white/20 bg-white/10 px-2 py-1 text-[10px] font-bold"
                >
                  🎁 {pr.code}: {lang === "vi" ? pr.titleVi.split("—")[0] : pr.titleEn.split("—")[0]}
                </span>
              ))}
          </div>
        </div>
      </section>

      {/* 2. PROMINENT INLINE AI PACKAGE ADVISOR BOX */}
      <section className="rounded-2xl border border-tango-orange/35 bg-white p-4 shadow-sm dark:border-tango-orange/30 dark:bg-tango-surface">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-tango-warm text-white shadow-sm">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-tango-ink dark:text-white">
                {lang === "vi" ? "Tư vấn chọn gói bằng AI — Ta.Tango" : "Ta.Tango AI Pass Advisor"}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === "vi"
                  ? "Chọn tần suất đi nhảy để AI tính gói tiết kiệm nhất cho bạn:"
                  : "Pick your dance frequency for an instant break-even recommendation:"}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1.5 text-[11px] font-bold">
          <button
            onClick={() => setInlineAiPick("first")}
            className={`rounded-xl py-2 transition ${
              inlineAiPick === "first"
                ? "bg-tango-rose text-white shadow-sm"
                : "bg-tango-ivory text-tango-ink hover:bg-tango-rose/10 dark:bg-tango-obsidian dark:text-slate-200"
            }`}
          >
            ✨ {lang === "vi" ? "Lần đầu" : "First Time"}
          </button>
          <button
            onClick={() => setInlineAiPick("weekly")}
            className={`rounded-xl py-2 transition ${
              inlineAiPick === "weekly"
                ? "bg-tango-teal text-white shadow-sm"
                : "bg-tango-ivory text-tango-ink hover:bg-tango-teal/10 dark:bg-tango-obsidian dark:text-slate-200"
            }`}
          >
            🔥 {lang === "vi" ? "Mỗi Thứ Tư" : "Weekly"}
          </button>
          <button
            onClick={() => setInlineAiPick("busy")}
            className={`rounded-xl py-2 transition ${
              inlineAiPick === "busy"
                ? "bg-tango-orange text-white shadow-sm"
                : "bg-tango-ivory text-tango-ink hover:bg-tango-orange/10 dark:bg-tango-obsidian dark:text-slate-200"
            }`}
          >
            ✈️ {lang === "vi" ? "Hay bận" : "Busy/Travel"}
          </button>
        </div>

        {inlineRec && (
          <div className="mt-3 rounded-xl border border-tango-teal/20 bg-tango-ivory p-3 text-xs dark:bg-tango-obsidian">
            <p className="leading-relaxed text-tango-ink dark:text-slate-200">
              {inlineRec.text}
            </p>
            {inlineRec.pkg && (
              <button
                onClick={() => requestPackageCheckout(inlineRec.pkg!.id)}
                className="mt-2 w-full rounded-xl bg-tango-rose py-2 text-xs font-bold text-white shadow-sm"
              >
                {lang === "vi"
                  ? `Đăng ký ${inlineRec.pkg.nameVi} (${formatVnd(inlineRec.pkg.priceVnd)})`
                  : `Register ${inlineRec.pkg.nameEn} (${formatVnd(inlineRec.pkg.priceVnd)})`}
              </button>
            )}
          </div>
        )}

        <button
          onClick={() => setConciergeOpen(true)}
          className="mt-2.5 w-full rounded-xl border border-tango-teal/25 bg-tango-teal/10 py-2 text-xs font-bold text-tango-teal-dark transition hover:bg-tango-teal/20 dark:text-tango-amber"
        >
          💬 {lang === "vi" ? "Hỏi trực tiếp Trợ lý AI (giờ mở cửa, bảo lưu, ưu đãi...)" : "Chat directly with Ta.Tango AI Concierge"}
        </button>
      </section>

      {/* 3. PACKAGE LIST HEADER & CATEGORY TABS */}
      <div>
        <h3 className="text-base font-extrabold text-tango-ink dark:text-white">
          {lang === "vi" ? "Danh sách các gói đăng ký" : "All Practilonga Passes"}
        </h3>
        <div className="mt-2 grid grid-cols-4 gap-1 rounded-2xl bg-white p-1 shadow-sm dark:bg-tango-surface">
          {[
            { id: "all", vi: "Tất cả", en: "All" },
            { id: "unlimited", vi: "Unlimited", en: "Unlimited" },
            { id: "session_pack", vi: "Gói buổi", en: "Sessions" },
            { id: "trial", vi: "Lần đầu", en: "Trial" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() =>
                setCatTab(tab.id as "all" | "unlimited" | "session_pack" | "trial")
              }
              className={`rounded-xl py-1.5 text-[11px] font-bold transition ${
                catTab === tab.id
                  ? "bg-tango-teal text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {lang === "vi" ? tab.vi : tab.en}
            </button>
          ))}
        </div>
      </div>

      {/* 4. ATTRACTIVE PACKAGE CARDS */}
      <div className="space-y-3">
        {visiblePackages.map((pkg) => {
          const lockedFirstTime = Boolean(currentUser && pkg.oneTimeOnly && hasUsedFirstTime);
          return (
            <div
              key={pkg.id}
              className={`relative overflow-hidden rounded-2xl border bg-white p-4 shadow-sm transition dark:bg-tango-surface ${
                pkg.isPopular
                  ? "border-tango-rose shadow-tango-glow"
                  : "border-tango-teal/15 dark:border-slate-800"
              }`}
            >
              {(pkg.badgeVi || pkg.badgeEn) && (
                <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-tango-warm px-2.5 py-0.5 text-[11px] font-bold text-white">
                  <Sparkles className="h-3 w-3" />
                  {lang === "vi" ? pkg.badgeVi : pkg.badgeEn}
                </span>
              )}

              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-base font-bold text-tango-ink dark:text-white">
                    {lang === "vi" ? pkg.nameVi : pkg.nameEn}
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {lang === "vi" ? pkg.validityVi : pkg.validityEn}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-extrabold text-tango-teal-dark dark:text-tango-amber">
                    {formatVnd(pkg.priceVnd)}
                  </p>
                  <p className="text-[11px] font-semibold text-tango-rose">
                    ~{Math.round(pkg.effectiveRateVnd / 1000)}k /{" "}
                    {lang === "vi" ? "tối" : "night"}
                  </p>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                {pkg.savingsPercent ? (
                  <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
                    {lang === "vi"
                      ? `Tiết kiệm ${pkg.savingsPercent}%`
                      : `Save ${pkg.savingsPercent}%`}
                  </span>
                ) : null}
                <span className="text-slate-500 dark:text-slate-400">
                  👉 {lang === "vi" ? pkg.bestForVi : pkg.bestForEn}
                </span>
              </div>

              <button
                disabled={lockedFirstTime}
                onClick={() => requestPackageCheckout(pkg.id)}
                className={`mt-3 w-full rounded-xl py-2.5 text-xs font-bold text-white transition active:scale-95 ${
                  lockedFirstTime
                    ? "cursor-not-allowed bg-slate-300 text-slate-500 dark:bg-slate-700"
                    : pkg.isPopular
                    ? "bg-tango-rose shadow-tango-glow"
                    : "bg-tango-teal shadow-tango-soft"
                }`}
              >
                {lockedFirstTime
                  ? lang === "vi"
                    ? "Đã sử dụng ưu đãi lần đầu"
                    : "First-Time offer already used"
                  : currentUser
                  ? lang === "vi"
                    ? "Đăng ký gói & Thanh toán VietQR"
                    : "Register & Pay via VietQR"
                  : lang === "vi"
                  ? "Đăng ký gói này"
                  : "Register This Pass"}
              </button>
            </div>
          );
        })}
      </div>

      {/* Logged-in User's Recent Transactions */}
      {currentUser &&
        payments.filter((p) => p.studentCode === currentUser.studentCode).length > 0 && (
          <div className="rounded-2xl border border-tango-teal/15 bg-white p-4 dark:border-slate-800 dark:bg-tango-surface">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {lang === "vi" ? "Giao dịch mua gói của bạn" : "Your Pass Transactions"}
            </h4>
            <div className="mt-2 space-y-2">
              {payments
                .filter((p) => p.studentCode === currentUser.studentCode)
                .map((pay) => (
                  <div
                    key={pay.id}
                    className="flex items-center justify-between rounded-xl bg-tango-ivory p-2.5 text-xs dark:bg-tango-obsidian"
                  >
                    <div>
                      <p className="font-bold text-tango-ink dark:text-white">
                        {lang === "vi" ? pay.packageNameVi : pay.packageNameEn}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatVnd(pay.amountVnd)} · {pay.transferCode}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        pay.status === "approved"
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-tango-amber/20 text-tango-orange"
                      }`}
                    >
                      {pay.status === "approved"
                        ? lang === "vi"
                          ? "✓ Đã xác thực & Cấp gói"
                          : "✓ Verified & Active"
                        : lang === "vi"
                        ? "Chờ xác thực"
                        : "Pending"}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        )}

      {/* VIETQR CHECKOUT + TRANSACTION VERIFICATION MODAL */}
      {checkoutPkg && currentUser && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm sm:items-center">
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl dark:bg-tango-surface">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-tango-teal-dark dark:text-white">
                {lang === "vi" ? "Thanh toán & Xác thực VietQR" : "VietQR Payment & Verification"}
              </h3>
              <button
                onClick={() => setCheckoutPkg(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 rounded-2xl bg-tango-ivory p-3 text-xs dark:bg-tango-obsidian">
              <p className="font-bold text-tango-ink dark:text-white">
                {lang === "vi" ? checkoutPkg.nameVi : checkoutPkg.nameEn}
              </p>
              <p className="text-slate-500">
                {lang === "vi" ? checkoutPkg.validityVi : checkoutPkg.validityEn}
              </p>
            </div>

            {/* Promo Code */}
            <div className="mt-3 flex gap-2">
              <div className="relative flex-1">
                <Tag className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder={
                    lang === "vi" ? "Mã khuyến mãi (VD: BRINGFRIEND)" : "Promo code (e.g. BRINGFRIEND)"
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs uppercase outline-none focus:border-tango-teal dark:border-slate-700 dark:bg-tango-obsidian"
                />
              </div>
              <button
                onClick={() => setAppliedPromoCode(promoInput.trim())}
                className="rounded-xl bg-tango-teal/15 px-3 text-xs font-bold text-tango-teal-dark dark:text-tango-amber"
              >
                {lang === "vi" ? "Áp dụng" : "Apply"}
              </button>
            </div>
            {matchedPromo && (
              <p className="mt-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                ✓ {lang === "vi" ? matchedPromo.titleVi : matchedPromo.titleEn}
              </p>
            )}

            {/* Dynamic VietQR Image */}
            {(() => {
              const finalAmt = calcFinalAmount(checkoutPkg);
              const transferCode = `TATANGO ${currentUser.studentCode.replace("-", "")} ${checkoutPkg.code}`;
              const qrUrl = `https://img.vietqr.io/image/${studioSettings.bankId}-${studioSettings.bankAccountNo}-compact2.png?amount=${finalAmt}&addInfo=${encodeURIComponent(transferCode)}&accountName=${encodeURIComponent(studioSettings.bankAccountName)}`;
              return (
                <>
                  <div className="mt-3 flex flex-col items-center rounded-2xl border border-tango-teal/20 bg-white p-3">
                    <img src={qrUrl} alt="VietQR" className="h-52 w-52 object-contain" />
                    <p className="mt-1 text-base font-extrabold text-tango-rose">
                      {formatVnd(finalAmt)}
                    </p>
                  </div>

                  <div className="mt-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between rounded-xl bg-tango-ivory px-3 py-2 dark:bg-tango-obsidian">
                      <span>
                        {studioSettings.bankId} · <strong>{studioSettings.bankAccountNo}</strong> ({studioSettings.bankAccountName})
                      </span>
                      <button
                        onClick={() => copyText("acc", studioSettings.bankAccountNo)}
                        className="flex items-center gap-1 font-bold text-tango-teal"
                      >
                        {copiedField === "acc" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        Copy
                      </button>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-tango-ivory px-3 py-2 dark:bg-tango-obsidian">
                      <span>
                        {lang === "vi" ? "Nội dung:" : "Note:"} <strong>{transferCode}</strong>
                      </span>
                      <button
                        onClick={() => copyText("note", transferCode)}
                        className="flex items-center gap-1 font-bold text-tango-teal"
                      >
                        {copiedField === "note" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        Copy
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}

            {/* Transaction Verification Input */}
            <div className="mt-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
              <label className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                <ShieldCheck className="h-4 w-4" />
                {lang === "vi"
                  ? "Xác thực giao dịch tự động (nhập Mã GD ngân hàng)"
                  : "Auto-Verify Transaction (enter Bank Ref Code)"}
              </label>
              <input
                value={bankRefInput}
                onChange={(e) => setBankRefInput(e.target.value)}
                placeholder={
                  lang === "vi"
                    ? "VD: FT2635012345 (nhập ≥6 ký tự để tự kích hoạt gói ngay)"
                    : "e.g. FT2635012345 (6+ chars for instant auto-activation)"
                }
                className="mt-1.5 w-full rounded-xl border border-emerald-500/30 bg-white px-3 py-2 text-xs uppercase outline-none dark:bg-tango-obsidian"
              />
              <p className="mt-1 text-[10px] text-slate-600 dark:text-slate-300">
                {lang === "vi"
                  ? "Nếu để trống, giao dịch sẽ gửi sang Admin xác thực thủ công."
                  : "Leave blank to submit for manual Admin verification."}
              </p>
            </div>

            {verifyBanner && (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-600 p-3 text-xs font-bold text-white">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {verifyBanner.auto
                    ? lang === "vi"
                      ? "Xác thực thành công! Gói đã tự động cập nhật vào thẻ QR & hệ thống quản trị."
                      : "Verified! Pass automatically added to your QR Pass & Admin system."
                    : lang === "vi"
                    ? "Đã gửi giao dịch! Admin sẽ xác thực & cấp gói cho bạn."
                    : "Submitted! Admin will verify and issue your pass."}
                </span>
              </div>
            )}

            <button
              onClick={handleConfirmTransfer}
              className="mt-3 w-full rounded-2xl bg-tango-rose py-3 text-sm font-bold text-white shadow-tango-glow transition active:scale-95"
            >
              {bankRefInput.trim().length >= 6
                ? lang === "vi"
                  ? "Xác thực giao dịch & Kích hoạt gói ngay"
                  : "Verify Transaction & Activate Pass Now"
                : lang === "vi"
                ? "Tôi đã chuyển khoản (Gửi Admin xác thực)"
                : "I Have Transferred (Send for Approval)"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
