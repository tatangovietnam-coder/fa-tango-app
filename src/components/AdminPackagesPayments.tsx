"use client";

import React, { useState } from "react";
import { PackageEditor } from "./PackageEditor";
import { Settings2, Tag } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { money, stamp, status } from "@/lib/display";
import { PaymentRecord } from "@/lib/types";

export default function AdminPackagesPayments() {
  const {
    lang,
    payments,
    vi,
    promotions,
    addPromotion,
    studioSettings,
    updateStudioSettings,
  } = useApp();

  const [until, setUntil] = useState("");
  const [subTab, setSubTab] = useState<"approve" | "packages" | "settings">(
    "approve",
  );
  const [promoCode, setPromoCode] = useState("");
  const [promoTitleVi, setPromoTitleVi] = useState("");
  const [promoAmount, setPromoAmount] = useState("50000");

  const [bankDraft, setBankDraft] = useState(studioSettings);
  const [savedBank, setSavedBank] = useState(false);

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
          { id: "packages", vi: "Quản lý gói", en: "Passes" },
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
          <PackageEditor />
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
