"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  MessageCircleHeart,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { DEMO_STUDENT } from "@/lib/seedData";
import { PackagePlan } from "@/lib/types";

function formatVnd(amount: number) {
  return amount.toLocaleString("vi-VN") + "₫";
}

export default function PackagesPayment() {
  const {
    lang,
    packages,
    promotions,
    hasUsedFirstTime,
    payments,
    submitPayment,
    studioSettings,
    setConciergeOpen,
    selectedPackageIdForCheckout,
    setSelectedPackageIdForCheckout,
  } = useApp();

  const [catTab, setCatTab] = useState<"unlimited" | "session_pack" | "trial">("unlimited");
  const [checkoutPkg, setCheckoutPkg] = useState<PackagePlan | null>(null);
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  // Jump straight to checkout if AI Concierge recommended a package
  useEffect(() => {
    if (selectedPackageIdForCheckout) {
      const found = packages.find((p) => p.id === selectedPackageIdForCheckout);
      if (found) setCheckoutPkg(found);
      setSelectedPackageIdForCheckout(null);
    }
  }, [selectedPackageIdForCheckout, packages, setSelectedPackageIdForCheckout]);

  const activePackages = packages
    .filter((p) => p.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const visiblePackages = activePackages.filter((p) => {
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
    if (!checkoutPkg) return;
    const finalAmt = calcFinalAmount(checkoutPkg);
    const transferCode = `FATANGO ${DEMO_STUDENT.studentCode.replace("-", "")} ${checkoutPkg.code}`;
    submitPayment(checkoutPkg, finalAmt, transferCode, matchedPromo?.code);
    setSubmittedNotice(true);
    setTimeout(() => {
      setSubmittedNotice(false);
      setCheckoutPkg(null);
      setAppliedPromoCode(null);
      setPromoInput("");
    }, 1500);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-tango-ink dark:text-white">
            {lang === "vi" ? "Chọn Gói & Thanh toán VietQR" : "Passes & VietQR Payment"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === "vi"
              ? "Hạn sử dụng chỉ bắt đầu tính từ buổi đầu tiên bạn quét QR check-in."
              : "Validity starts only on your very first QR check-in."}
          </p>
        </div>
        <button
          onClick={() => setConciergeOpen(true)}
          className="flex shrink-0 items-center gap-1 rounded-full bg-tango-teal/15 px-3 py-1.5 text-[11px] font-bold text-tango-teal-dark dark:text-tango-amber"
        >
          <MessageCircleHeart className="h-3.5 w-3.5" />
          {lang === "vi" ? "Gợi ý gói" : "Help me pick"}
        </button>
      </div>

      {/* Category Tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-white p-1 shadow-sm dark:bg-tango-surface">
        {[
          { id: "unlimited", vi: "Unlimited", en: "Unlimited" },
          { id: "session_pack", vi: "Gói buổi", en: "Session Packs" },
          { id: "trial", vi: "Lần đầu & Lẻ", en: "Trial & Drop-in" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setCatTab(tab.id as "unlimited" | "session_pack" | "trial")}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              catTab === tab.id
                ? "bg-tango-teal text-white shadow-sm"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            {lang === "vi" ? tab.vi : tab.en}
          </button>
        ))}
      </div>

      {/* Package Cards */}
      <div className="space-y-3">
        {visiblePackages.map((pkg) => {
          const lockedFirstTime = pkg.oneTimeOnly && hasUsedFirstTime;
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
                  <h3 className="text-base font-bold text-tango-ink dark:text-white">
                    {lang === "vi" ? pkg.nameVi : pkg.nameEn}
                  </h3>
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
                onClick={() => setCheckoutPkg(pkg)}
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
                  : lang === "vi"
                  ? "Chọn gói & Tạo mã VietQR"
                  : "Select & Generate VietQR"}
              </button>
            </div>
          );
        })}
      </div>

      {/* Recent Payments */}
      {payments.filter((p) => p.studentCode === DEMO_STUDENT.studentCode).length > 0 && (
        <div className="rounded-2xl border border-tango-teal/15 bg-white p-4 dark:border-slate-800 dark:bg-tango-surface">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {lang === "vi" ? "Lịch sử thanh toán của bạn" : "Your Payment History"}
          </h4>
          <div className="mt-2 space-y-2">
            {payments
              .filter((p) => p.studentCode === DEMO_STUDENT.studentCode)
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
                        ? "Đã kích hoạt"
                        : "Approved"
                      : lang === "vi"
                      ? "Chờ duyệt"
                      : "Pending"}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* VietQR Checkout Modal */}
      {checkoutPkg && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm sm:items-center">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl dark:bg-tango-surface">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-tango-teal-dark dark:text-white">
                {lang === "vi" ? "Thanh toán VietQR (0đ phí)" : "VietQR Transfer (Zero Fee)"}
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
              const transferCode = `FATANGO ${DEMO_STUDENT.studentCode.replace("-", "")} ${checkoutPkg.code}`;
              const qrUrl = `https://img.vietqr.io/image/${studioSettings.bankId}-${studioSettings.bankAccountNo}-compact2.png?amount=${finalAmt}&addInfo=${encodeURIComponent(transferCode)}&accountName=${encodeURIComponent(studioSettings.bankAccountName)}`;
              return (
                <>
                  <div className="mt-4 flex flex-col items-center rounded-2xl border border-tango-teal/20 bg-white p-3">
                    <img
                      src={qrUrl}
                      alt="VietQR"
                      className="h-56 w-56 object-contain"
                    />
                    <p className="mt-1 text-base font-extrabold text-tango-rose">
                      {formatVnd(finalAmt)}
                    </p>
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between rounded-xl bg-tango-ivory px-3 py-2 dark:bg-tango-obsidian">
                      <span>
                        {studioSettings.bankId} · <strong>{studioSettings.bankAccountNo}</strong>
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

            <button
              onClick={handleConfirmTransfer}
              className="mt-4 w-full rounded-2xl bg-tango-rose py-3 text-sm font-bold text-white shadow-tango-glow transition active:scale-95"
            >
              {submittedNotice
                ? lang === "vi"
                  ? "✓ Đã gửi xác nhận! Chờ Admin duyệt..."
                  : "✓ Sent! Waiting for Admin approval..."
                : lang === "vi"
                ? "Tôi đã chuyển khoản xong"
                : "I Have Completed the Transfer"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
