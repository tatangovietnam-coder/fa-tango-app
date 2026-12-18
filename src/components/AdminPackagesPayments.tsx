"use client";

import { PairInfo } from "./PackagesPayment";
import ManualOffers from "./ManualOffers";
import { BannerManager } from "./Campaigns";
import { useState } from "react";
import { PackageEditor } from "./PackageEditor";
import { Settings2 } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { money, stamp, status } from "@/lib/display";
import { PaymentRecord } from "@/lib/types";

export default function AdminPackagesPayments() {
  const {
    lang,
    payments,
    vi,

    studioSettings,
    updateStudioSettings,
  } = useApp();

  const [subTab, setSubTab] = useState<
    "approve" | "packages" | "settings" | "offers" | "art"
  >("approve");
  const [bankDraft, setBankDraft] = useState(studioSettings);
  const [savedBank, setSavedBank] = useState(false);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-white p-1 shadow-sm dark:bg-tango-surface">
        {[
          { id: "approve", vi: "Duyệt VietQR", en: "Approve" },
          { id: "packages", vi: "Quản lý gói", en: "Passes" },
          { id: "offers", vi: "Ưu đãi", en: "Offers" },
          { id: "art", vi: "Banner", en: "Banners" },
          { id: "settings", vi: "Cài đặt", en: "Settings" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() =>
              setSubTab(
                t.id as "approve" | "packages" | "settings" | "offers" | "art",
              )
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
            <Review key={o.id + o.amountVnd} o={o} />
          ))}
        </div>
      )}
      {/* 2. DYNAMIC PACKAGE & PROMO MANAGER */}
      {subTab === "packages" && (
        <div className="space-y-4">
          <PackageEditor />
        </div>
      )}

      {subTab === "offers" && <ManualOffers />}
      {subTab === "art" && <BannerManager />}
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
      await review(o.id, accept, ref, o.amountVnd);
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
      <PairInfo order={o} />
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
