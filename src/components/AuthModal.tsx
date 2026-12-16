"use client";

import React, { useState } from "react";
import { Calendar, Lock, Mail, Phone, User, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { DanceRole } from "@/lib/types";

export default function AuthModal() {
  const {
    lang,
    authModalOpen,
    setAuthModalOpen,
    authModalMode,
    setAuthModalMode,
    registerAccount,
    loginAccount,
  } = useApp();

  // Registration 5 required fields (+ danceRole)
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [birthday, setBirthday] = useState("");
  const [danceRole, setDanceRole] = useState<DanceRole>("follower");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res =
        authModalMode === "register"
          ? await registerAccount({
              fullName,
              email,
              phone,
              password,
              birthday,
              danceRole,
            })
          : await loginAccount(email, password);
      if (!res.ok) setError(res.error || "Error");
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (demoEmail: string) => {
    setError(null);
    setSubmitting(true);
    await loginAccount(demoEmail, "demo1234");
    setSubmitting(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm sm:items-center">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl dark:bg-tango-surface">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-tango-teal-dark dark:text-white">
              {authModalMode === "register"
                ? lang === "vi"
                  ? "Đăng ký tài khoản Ta.Tango"
                  : "Create Ta.Tango Account"
                : lang === "vi"
                ? "Đăng nhập Ta.Tango"
                : "Sign In to Ta.Tango"}
            </h3>
            <p className="text-[11px] text-slate-500">
              {lang === "vi"
                ? "Đăng nhập để mua gói, nhận thẻ QR & theo dõi tiến bộ."
                : "Sign in to purchase passes, get your QR Pass & track progress."}
            </p>
          </div>
          <button
            onClick={() => setAuthModalOpen(false)}
            className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-tango-ivory p-1 text-xs font-bold dark:bg-tango-obsidian">
          <button
            type="button"
            onClick={() => {
              setAuthModalMode("register");
              setError(null);
            }}
            className={`rounded-lg py-2 transition ${
              authModalMode === "register"
                ? "bg-tango-teal text-white"
                : "text-slate-500"
            }`}
          >
            {lang === "vi" ? "Đăng ký mới" : "Sign Up"}
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthModalMode("login");
              setError(null);
            }}
            className={`rounded-lg py-2 transition ${
              authModalMode === "login"
                ? "bg-tango-teal text-white"
                : "text-slate-500"
            }`}
          >
            {lang === "vi" ? "Đã có tài khoản" : "Sign In"}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-2.5 text-xs">
          {authModalMode === "register" && (
            <>
              <div>
                <label className="font-semibold text-slate-600 dark:text-slate-300">
                  {lang === "vi" ? "Họ và tên *" : "Full Name *"}
                </label>
                <div className="relative mt-1">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={lang === "vi" ? "VD: Nguyễn Minh Anh" : "e.g. Minh Anh Nguyen"}
                    className="w-full rounded-xl border border-slate-200 bg-tango-ivory py-2 pl-8 pr-3 outline-none focus:border-tango-teal dark:border-slate-700 dark:bg-tango-obsidian"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="font-semibold text-slate-600 dark:text-slate-300">
              Email *
            </label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 bg-tango-ivory py-2 pl-8 pr-3 outline-none focus:border-tango-teal dark:border-slate-700 dark:bg-tango-obsidian"
              />
            </div>
          </div>

          {authModalMode === "register" && (
            <>
              <div>
                <label className="font-semibold text-slate-600 dark:text-slate-300">
                  {lang === "vi" ? "Số điện thoại *" : "Phone Number *"}
                </label>
                <div className="relative mt-1">
                  <Phone className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0908 123 456"
                    className="w-full rounded-xl border border-slate-200 bg-tango-ivory py-2 pl-8 pr-3 outline-none focus:border-tango-teal dark:border-slate-700 dark:bg-tango-obsidian"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-600 dark:text-slate-300">
                  {lang === "vi" ? "Ngày sinh * (để nhận quà sinh nhật)" : "Birthday * (for birthday gift)"}
                </label>
                <div className="relative mt-1">
                  <Calendar className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="date"
                    required
                    value={birthday}
                    onChange={(e) => setBirthday(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-tango-ivory py-2 pl-8 pr-3 outline-none focus:border-tango-teal dark:border-slate-700 dark:bg-tango-obsidian"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-600 dark:text-slate-300">
                  {lang === "vi" ? "Vai trò nhảy" : "Dance Role"}
                </label>
                <div className="mt-1 grid grid-cols-3 gap-1.5">
                  {(["leader", "follower", "both"] as DanceRole[]).map((r) => (
                    <button
                      type="button"
                      key={r}
                      onClick={() => setDanceRole(r)}
                      className={`rounded-xl py-1.5 font-bold capitalize ${
                        danceRole === r
                          ? "bg-tango-teal text-white"
                          : "bg-tango-ivory text-slate-600 dark:bg-tango-obsidian dark:text-slate-400"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div>
            <label className="font-semibold text-slate-600 dark:text-slate-300">
              {lang === "vi" ? "Mật khẩu *" : "Password *"}
            </label>
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 bg-tango-ivory py-2 pl-8 pr-3 outline-none focus:border-tango-teal dark:border-slate-700 dark:bg-tango-obsidian"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-tango-rose/10 px-3 py-2 text-[11px] font-semibold text-tango-rose">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-tango-rose py-3 text-sm font-bold text-white shadow-tango-glow transition active:scale-95"
          >
            {submitting
              ? "..."
              : authModalMode === "register"
              ? lang === "vi"
                ? "Đăng ký & Tiếp tục"
                : "Create Account & Continue"
              : lang === "vi"
              ? "Đăng nhập"
              : "Sign In"}
          </button>
        </form>

        {/* Role-based Quick Login for Studio Testing */}
        {authModalMode === "login" && (
          <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
            <p className="mb-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {lang === "vi"
                ? "Đăng nhập nhanh theo phân quyền (Test)"
                : "Quick Role Sign-In (Demo)"}
            </p>
            <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => void quickLogin("minhanh@tatango.vn")}
                className="rounded-xl bg-tango-teal/15 py-2 text-tango-teal-dark dark:text-tango-amber"
              >
                👤 {lang === "vi" ? "Học viên" : "Student"}
              </button>
              <button
                type="button"
                onClick={() => void quickLogin("teacher@tatango.vn")}
                className="rounded-xl bg-tango-orange/15 py-2 text-tango-orange"
              >
                🕺 {lang === "vi" ? "Giáo viên" : "Teacher"}
              </button>
              <button
                type="button"
                onClick={() => void quickLogin("admin@tatango.vn")}
                className="rounded-xl bg-tango-rose/15 py-2 text-tango-rose"
              >
                🛡️ {lang === "vi" ? "Quản trị" : "Admin"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
