"use client";

import React, { useState } from "react";
import { Eye, EyeOff, Plus, Settings2, Tag } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { money, stamp, status } from "@/lib/display";
import { PassCategory, PaymentRecord } from "@/lib/types";

export default function AdminPackagesPayments() {
  const {
    lang,
    payments,
    vi,
    packages,
    addPackage,
    togglePackageActive,
    promotions,
    addPromotion,
    studioSettings,
    updateStudioSettings,
  } = useApp();

  const [until, setUntil] = useState("");
  const [subTab, setSubTab] = useState<"approve" | "packages" | "settings">(
    "approve",
  );
  const [newPkgNameVi, setNewPkgNameVi] = useState("");
  const [newPkgNameEn, setNewPkgNameEn] = useState("");
  const [newPkgPrice, setNewPkgPrice] = useState("600000");
  const [newPkgCredits, setNewPkgCredits] = useState("5");
  const [newPkgCat, setNewPkgCat] = useState<PassCategory>("session_pack");

  const [promoCode, setPromoCode] = useState("");
  const [promoTitleVi, setPromoTitleVi] = useState("");
  const [promoAmount, setPromoAmount] = useState("50000");

  const [bankDraft, setBankDraft] = useState(studioSettings);
  const [savedBank, setSavedBank] = useState(false);

  const handleAddPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPkgNameVi.trim()) return;
    const price = Number(newPkgPrice) || 0;
    const credits =
      newPkgCat === "unlimited" ? null : Number(newPkgCredits) || 1;
    if (
      !(await addPackage({
        code: `NEW${Date.now().toString().slice(-3)}`,
        category: newPkgCat,
        nameVi: newPkgNameVi.trim(),
        nameEn: newPkgNameEn.trim() || newPkgNameVi.trim(),
        priceVnd: price,
        effectiveRateVnd: credits
          ? Math.round(price / credits)
          : Math.round(price / 13),
        credits,
        durationDays: 90,
        validityVi: credits
          ? `Hạn 3 tháng (${credits} buổi)`
          : "Không giới hạn 3 tháng",
        validityEn: credits
          ? `Valid 3 months (${credits} sessions)`
          : "3 months unlimited",
        bestForVi: "Gói linh hoạt mới cập nhật",
        bestForEn: "Newly added flexible pass",
        freezeDaysAllowed: 0,
        badgeVi: "Mới",
        badgeEn: "New",
        isActive: true,
      }))
    )
      return;
    setNewPkgNameVi("");
    setNewPkgNameEn("");
  };

  const handleAddPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCode.trim()) return;
    if (
      !(await addPromotion({
        code: promoCode.trim().toUpperCase(),
        titleVi:
          promoTitleVi.trim() ||
          `Giảm ${Number(promoAmount).toLocaleString("vi-VN")}đ`,
        titleEn:
          promoTitleVi.trim() ||
          `${Number(promoAmount).toLocaleString("vi-VN")} VND Off`,
        discountType: "fixed_vnd",
        discountValue: Number(promoAmount) || 50000,
        validUntil: until,
        isActive: true,
      }))
    )
      return;
    setPromoCode("");
    setPromoTitleVi("");
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-white p-1 shadow-sm dark:bg-tango-surface">
        {[
          { id: "approve", vi: "Duyệt VietQR", en: "Approve" },
          { id: "packages", vi: "Gói & Promo", en: "Passes" },
          { id: "settings", vi: "Cài đặt", en: "Settings" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() =>
              setSubTab(t.id as "approve" | "packages" | "settings")
            }
            className={`rounded-xl py-2 text-xs font-bold transition ${
              subTab === t.id
                ? "bg-tango-teal text-white"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            {lang === "vi" ? t.vi : t.en}
          </button>
        ))}
      </div>

      {/* 1. APPROVE VIETQR PAYMENTS */}
      {subTab === "approve" && (
        <div className="space-y-3">
          <h3 className="font-bold">
            {vi ? "Đối soát chuyển khoản" : "Transfer review"} ·{" "}
            {payments.length}
          </h3>
          {payments.map((o) => (
            <Review key={o.id} o={o} />
          ))}
        </div>
      )}
      {/* 2. DYNAMIC PACKAGE & PROMO MANAGER */}
      {subTab === "packages" && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddPackage}
            className="space-y-2.5 rounded-2xl border border-tango-teal/20 bg-white p-4 dark:border-slate-800 dark:bg-tango-surface"
          >
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-tango-teal">
              <Plus className="h-4 w-4" />
              {lang === "vi"
                ? "Thêm gói mới (Tự cập nhật lên app & AI)"
                : "Add New Pass (Live Sync)"}
            </h3>
            <input
              value={newPkgNameVi}
              onChange={(e) => setNewPkgNameVi(e.target.value)}
              placeholder="Tên gói Tiếng Việt (VD: Gói 5 Buổi Mùa Hè)"
              className="w-full rounded-xl border border-slate-200 bg-tango-ivory px-3 py-2 text-xs dark:border-slate-700 dark:bg-tango-obsidian"
            />
            <input
              value={newPkgNameEn}
              onChange={(e) => setNewPkgNameEn(e.target.value)}
              placeholder="English Name (e.g. Summer 5-Session Pass)"
              className="w-full rounded-xl border border-slate-200 bg-tango-ivory px-3 py-2 text-xs dark:border-slate-700 dark:bg-tango-obsidian"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                required
                min="1"
                value={newPkgPrice}
                onChange={(e) => setNewPkgPrice(e.target.value)}
                placeholder="Giá VND"
                className="rounded-xl border border-slate-200 bg-tango-ivory px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-tango-obsidian"
              />
              <input
                type="number"
                value={newPkgCredits}
                onChange={(e) => setNewPkgCredits(e.target.value)}
                placeholder="Số buổi"
                className="rounded-xl border border-slate-200 bg-tango-ivory px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-tango-obsidian"
              />
              <select
                value={newPkgCat}
                onChange={(e) => setNewPkgCat(e.target.value as PassCategory)}
                className="rounded-xl border border-slate-200 bg-tango-ivory px-2 py-2 text-xs dark:border-slate-700 dark:bg-tango-obsidian"
              >
                <option value="session_pack">Session</option>
                <option value="unlimited">Unlimited</option>
                <option value="single">Drop-in</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-tango-teal py-2 text-xs font-bold text-white"
            >
              {lang === "vi" ? "+ Lưu gói mới" : "+ Publish New Pass"}
            </button>
          </form>

          {/* Existing Packages Toggle */}
          <div className="space-y-2">
            {packages.map((pkg) => (
              <div
                key={pkg.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs dark:border-slate-800 dark:bg-tango-surface"
              >
                <div>
                  <p className="font-bold text-tango-ink dark:text-white">
                    {lang === "vi" ? pkg.nameVi : pkg.nameEn}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {pkg.priceVnd.toLocaleString("vi-VN")}₫ · {pkg.code}
                  </p>
                </div>
                <button
                  onClick={() => togglePackageActive(pkg.id)}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
                    pkg.isActive
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-slate-200 text-slate-500 dark:bg-slate-800"
                  }`}
                >
                  {pkg.isActive ? (
                    <Eye className="h-3.5 w-3.5" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" />
                  )}
                  {pkg.isActive ? "On" : "Hidden"}
                </button>
              </div>
            ))}
          </div>

          {/* Quick Promo Creator */}
          <form
            onSubmit={handleAddPromo}
            className="space-y-2 rounded-2xl border border-tango-orange/30 bg-white p-4 dark:border-slate-800 dark:bg-tango-surface"
          >
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-tango-orange">
              <Tag className="h-3.5 w-3.5" />
              {lang === "vi" ? "Tạo mã khuyến mãi nhanh" : "Create Promo Code"}
            </h4>
            <label>
              Hạn dùng / Valid until
              <input
                className="field"
                required
                type="date"
                value={until}
                onChange={(e) => setUntil(e.target.value)}
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder="CODE (VD: TET2027)"
                className="rounded-xl border border-slate-200 bg-tango-ivory px-3 py-2 text-xs uppercase dark:border-slate-700 dark:bg-tango-obsidian"
              />
              <input
                type="number"
                required
                min="1"
                value={promoAmount}
                onChange={(e) => setPromoAmount(e.target.value)}
                placeholder="Giảm VND"
                className="rounded-xl border border-slate-200 bg-tango-ivory px-3 py-2 text-xs dark:border-slate-700 dark:bg-tango-obsidian"
              />
            </div>
            <input
              value={promoTitleVi}
              onChange={(e) => setPromoTitleVi(e.target.value)}
              placeholder="Mô tả ngắn ưu đãi"
              className="w-full rounded-xl border border-slate-200 bg-tango-ivory px-3 py-2 text-xs dark:border-slate-700 dark:bg-tango-obsidian"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-tango-orange py-2 text-xs font-bold text-white"
            >
              {lang === "vi" ? "+ Tạo mã ưu đãi" : "+ Add Promo"}
            </button>
            <div className="pt-1 text-[11px] text-slate-500">
              {lang === "vi" ? "Đang hoạt động:" : "Active:"}{" "}
              {promotions.map((p) => p.code).join(", ")}
            </div>
          </form>
        </div>
      )}

      {/* 3. STUDIO VIETQR & CECI VENUE SETTINGS */}
      {subTab === "settings" && (
        <div className="space-y-3 rounded-2xl border border-tango-teal/20 bg-white p-4 dark:border-slate-800 dark:bg-tango-surface">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-tango-ink dark:text-white">
            <Settings2 className="h-4 w-4 text-tango-teal" />
            {lang === "vi"
              ? "Cấu hình VietQR & Địa điểm CECI"
              : "VietQR & CECI Venue Settings"}
          </h3>
          {[
            { key: "venueName", label: "Tên địa điểm (Venue)" },
            { key: "venueAddress", label: "Địa chỉ & Giờ mở cửa" },
            {
              key: "bankId",
              label: "Mã Ngân hàng VietQR (VD: MB, VCB, TCB, ACB)",
            },
            { key: "bankAccountNo", label: "Số tài khoản nhận học phí" },
            { key: "bankAccountName", label: "Tên chủ tài khoản (Không dấu)" },
          ].map((field) => (
            <div key={field.key}>
              <label className="text-[11px] font-semibold text-slate-500">
                {field.label}
              </label>
              <input
                value={bankDraft[field.key as keyof typeof bankDraft]}
                onChange={(e) =>
                  setBankDraft((prev) => ({
                    ...prev,
                    [field.key]: e.target.value,
                  }))
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-tango-ivory px-3 py-2 text-xs dark:border-slate-700 dark:bg-tango-obsidian"
              />
            </div>
          ))}
          <button
            onClick={async () => {
              if (!(await updateStudioSettings(bankDraft))) return;
              setSavedBank(true);
              setTimeout(() => setSavedBank(false), 1800);
            }}
            className="w-full rounded-xl bg-tango-teal py-2.5 text-xs font-bold text-white"
          >
            {savedBank
              ? lang === "vi"
                ? "✓ Đã lưu cấu hình!"
                : "✓ Settings Saved!"
              : lang === "vi"
                ? "Lưu cài đặt Studio"
                : "Save Studio Settings"}
          </button>
        </div>
      )}
    </div>
  );
}

function Review({ o }: { o: PaymentRecord }) {
  const { vi, review } = useApp(),
    [ref, set] = useState(""),
    [busy, wait] = useState(false),
    [error, show] = useState("");
  async function finish(accept: boolean) {
    if (
      !confirm(
        accept
          ? vi
            ? "Đã kiểm tra tiền vào trên sao kê, đúng số tiền và nội dung?"
            : "Confirmed this transfer on the bank statement?"
          : vi
            ? "Từ chối đơn này?"
            : "Reject this order?",
      )
    )
      return;
    wait(true);
    try {
      await review(o.id, accept, ref);
    } catch (e) {
      show((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <article className="panel space-y-2">
      <h3>
        {o.studentName} · {o.studentCode}
      </h3>
      <p>
        {vi ? o.packageNameVi : o.packageNameEn} · <b>{money(o.amountVnd)}</b>
      </p>
      <p className="muted">
        {o.bankId} {o.accountNo} · {o.transferCode} · {stamp(o.createdAt)}{" "}
        {o.promoCode}
      </p>
      <p className="accent">
        {status(o.status, vi)}{" "}
        {o.verificationMode === "auto_verified" ? "· SePay" : o.reviewer}{" "}
        {o.bankRefCode} {o.approvedAt && stamp(o.approvedAt)}
      </p>
      {o.status === "pending" && (
        <>
          <label>
            {vi
              ? "Mã giao dịch trên sao kê ngân hàng"
              : "Bank statement reference"}
            <input
              className="field"
              value={ref}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          {error && <p className="accent">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button
              className="primary"
              onClick={() => finish(true)}
              disabled={busy || ref.trim().length < 3}
            >
              {vi ? "Xác nhận & cấp gói" : "Approve & issue"}
            </button>
            <button
              className="outlineBtn"
              onClick={() => finish(false)}
              disabled={busy}
            >
              {vi ? "Từ chối" : "Reject"}
            </button>
          </div>
        </>
      )}
    </article>
  );
}
