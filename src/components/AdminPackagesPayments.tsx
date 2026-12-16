"use client";

import React, { useState } from "react";
import { CheckCircle2, Eye, EyeOff, Plus, Settings2, Tag } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { PassCategory } from "@/lib/types";

export default function AdminPackagesPayments() {
  const {
    lang,
    payments,
    approvePayment,
    packages,
    addPackage,
    togglePackageActive,
    promotions,
    addPromotion,
    studioSettings,
    updateStudioSettings,
  } = useApp();

  const [subTab, setSubTab] = useState<"approve" | "packages" | "settings">("approve");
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

  const handleAddPackage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPkgNameVi.trim()) return;
    const price = Number(newPkgPrice) || 0;
    const credits = newPkgCat === "unlimited" ? null : Number(newPkgCredits) || 1;
    addPackage({
      code: `NEW${Date.now().toString().slice(-3)}`,
      category: newPkgCat,
      nameVi: newPkgNameVi.trim(),
      nameEn: newPkgNameEn.trim() || newPkgNameVi.trim(),
      priceVnd: price,
      effectiveRateVnd: credits ? Math.round(price / credits) : Math.round(price / 13),
      credits,
      durationDays: 90,
      validityVi: credits ? `Hạn 3 tháng (${credits} buổi)` : "Không giới hạn 3 tháng",
      validityEn: credits ? `Valid 3 months (${credits} sessions)` : "3 months unlimited",
      bestForVi: "Gói linh hoạt mới cập nhật",
      bestForEn: "Newly added flexible pass",
      freezeDaysAllowed: 0,
      badgeVi: "Mới",
      badgeEn: "New",
      isActive: true,
    });
    setNewPkgNameVi("");
    setNewPkgNameEn("");
  };

  const handleAddPromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCode.trim()) return;
    addPromotion({
      code: promoCode.trim().toUpperCase(),
      titleVi: promoTitleVi.trim() || `Giảm ${Number(promoAmount).toLocaleString("vi-VN")}đ`,
      titleEn: promoTitleVi.trim() || `${Number(promoAmount).toLocaleString("vi-VN")} VND Off`,
      discountType: "fixed_vnd",
      discountValue: Number(promoAmount) || 50000,
      validUntil: "2027-12-31",
      isActive: true,
    });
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
            onClick={() => setSubTab(t.id as "approve" | "packages" | "settings")}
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
          <h3 className="text-sm font-bold text-tango-ink dark:text-white">
            {lang === "vi"
              ? "Yêu cầu chuyển khoản VietQR (Duyệt 1 chạm)"
              : "VietQR Payment Queue (1-Tap Approval)"}
          </h3>
          {payments.map((pay) => (
            <div
              key={pay.id}
              className="rounded-2xl border border-tango-teal/15 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-tango-surface"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-bold text-tango-ink dark:text-white">
                    {pay.studentName} ({pay.studentCode})
                  </p>
                  <p className="text-xs text-slate-500">
                    {lang === "vi" ? pay.packageNameVi : pay.packageNameEn}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-tango-teal dark:text-tango-amber">
                    {pay.transferCode}
                    {pay.bankRefCode ? ` · Ref: ${pay.bankRefCode}` : ""}
                  </p>
                </div>
                <p className="text-sm font-extrabold text-tango-rose">
                  {pay.amountVnd.toLocaleString("vi-VN")}₫
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">{pay.createdAt}</span>
                {pay.status === "pending" ? (
                  <button
                    onClick={() => approvePayment(pay.id)}
                    className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition active:scale-95"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {lang === "vi" ? "Xác nhận & Cấp gói" : "Approve & Issue Pass"}
                  </button>
                ) : (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    ✓{" "}
                    {pay.verificationMode === "auto_verified"
                      ? lang === "vi"
                        ? "Tự động xác thực & Đã cấp gói"
                        : "Auto-verified & Issued"
                      : lang === "vi"
                      ? "Đã duyệt (Chờ check-in đầu)"
                      : "Approved (Pending 1st scan)"}
                  </span>
                )}
              </div>
            </div>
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
              {lang === "vi" ? "Thêm gói mới (Tự cập nhật lên app & AI)" : "Add New Pass (Live Sync)"}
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
                  {pkg.isActive ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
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
            <div className="grid grid-cols-2 gap-2">
              <input
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder="CODE (VD: TET2027)"
                className="rounded-xl border border-slate-200 bg-tango-ivory px-3 py-2 text-xs uppercase dark:border-slate-700 dark:bg-tango-obsidian"
              />
              <input
                type="number"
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
            {lang === "vi" ? "Cấu hình VietQR & Địa điểm CECI" : "VietQR & CECI Venue Settings"}
          </h3>
          {[
            { key: "venueName", label: "Tên địa điểm (Venue)" },
            { key: "venueAddress", label: "Địa chỉ & Giờ mở cửa" },
            { key: "bankId", label: "Mã Ngân hàng VietQR (VD: MB, VCB, TCB, ACB)" },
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
                  setBankDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-tango-ivory px-3 py-2 text-xs dark:border-slate-700 dark:bg-tango-obsidian"
              />
            </div>
          ))}
          <button
            onClick={() => {
              updateStudioSettings(bankDraft);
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
