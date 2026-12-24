import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useApp } from "@/context/AppContext";

import Dialog from "./Dialog";
export default function AuthModal() {
  const {
    authModalMode,
    setAuthModalMode,
    setAuthModalOpen,
    vi,
    authenticate,
    packages,
  } = useApp();
  const register = authModalMode === "register",
    [visible, show] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const [birthMonth, setMonth] = useState(""),
    [birthDay, setDay] = useState("");
  const limit =
    [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][Number(birthMonth) - 1] ??
    31;
  const plan = packages.find(
    (p) => p.code === sessionStorage.getItem("tatango.checkout"),
  );
  return (
    <Dialog
      close={() => setAuthModalOpen(false)}
      title={
        register
          ? vi
            ? "Tạo tài khoản"
            : "Create account"
          : vi
            ? "Đăng nhập"
            : "Sign in"
      }
    >
      {plan && (
        <p className="offerline mb-4">
          {vi ? "Gói đã chọn · " + plan.nameVi : "Selected · " + plan.nameEn}
        </p>
      )}
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const f = new FormData(e.currentTarget),
            get = (k: string) => String(f.get(k) || "");
          const rawPhone = get("phone").trim();
          const cleanPhone = rawPhone.replace(/[\s.-]/g, "");
          const info = {
            fullName: get("name").trim(),
            birthday: birthMonth + "-" + birthDay,
            phone: cleanPhone,
          };
          if (
            register &&
            (info.fullName.length < 2 ||
              !/^\+?\d{9,15}$/.test(info.phone) ||
              !birthMonth ||
              !birthDay ||
              Number(birthDay) > limit)
          )
            return setNotice(
              vi
                ? "Kiểm tra họ tên, số điện thoại và ngày sinh."
                : "Check your name, phone and birthday.",
            );
          if (!register && !rawPhone)
            return setNotice(
              vi
                ? "Vui lòng nhập số điện thoại."
                : "Please enter your phone number.",
            );
          show(false);
          setBusy(true);
          setNotice("");
          try {
            setNotice(
              await authenticate(
                register ? info.phone : rawPhone,
                get("password"),
                register ? info : undefined,
              ),
            );
          } catch {
            setNotice(vi ? "Kiểm tra kết nối mạng." : "Check your connection.");
          } finally {
            setBusy(false);
          }
        }}
      >
        {register && (
          <label>
            {vi ? "Họ và tên" : "Full name"}
            <input
              autoComplete="name"
              name="name"
              required
              maxLength={120}
              placeholder="Nguyễn Minh Anh"
            />
          </label>
        )}
        <label>
          {register
            ? vi
              ? "Số điện thoại"
              : "Phone number"
            : vi
              ? "Số điện thoại (hoặc Email)"
              : "Phone number (or Email)"}
          <input
            type={register ? "tel" : "text"}
            required
            autoComplete={register ? "tel" : "username"}
            name="phone"
            placeholder={register ? "09xx xxx xxx" : "09xx xxx xxx"}
          />
        </label>
        {register && (
          <fieldset>
            <legend className="font-bold">
              {vi ? "Ngày sinh" : "Birthday"}
            </legend>
            <div className="grid grid-cols-2 gap-3">
              <select
                aria-label={vi ? "Ngày" : "Day"}
                className="field"
                name="birthDay"
                autoComplete="bday-day"
                required
                value={birthDay}
                onChange={(e) => setDay(e.target.value)}
              >
                <option value="">{vi ? "Ngày" : "Day"}</option>
                {Array.from({ length: limit }, (_, i) =>
                  String(i + 1).padStart(2, "0"),
                ).map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
              <select
                aria-label={vi ? "Tháng" : "Month"}
                className="field"
                name="birthMonth"
                autoComplete="bday-month"
                required
                value={birthMonth}
                onChange={(e) => {
                  const m = e.target.value;
                  setMonth(m);
                  if (
                    Number(birthDay) >
                    ([31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][
                      Number(m) - 1
                    ] ?? 31)
                  )
                    setDay("");
                }}
              >
                <option value="">{vi ? "Tháng" : "Month"}</option>
                {Array.from({ length: 12 }, (_, i) =>
                  String(i + 1).padStart(2, "0"),
                ).map((m) => (
                  <option key={m} value={m}>
                    {vi ? "Tháng " + m : m}
                  </option>
                ))}
              </select>
            </div>
          </fieldset>
        )}
        <label>
          {vi ? "Mật khẩu" : "Password"}
          <span className="relative block">
            <input
              className="!pr-12"
              type={visible ? "text" : "password"}
              name="password"
              autoComplete={register ? "new-password" : "current-password"}
              minLength={register ? 8 : 1}
              required
              placeholder={
                register
                  ? vi
                    ? "Tối thiểu 8 ký tự"
                    : "8 characters minimum"
                  : "••••••••"
              }
            />
            <button
              type="button"
              aria-label="Hiện / ẩn mật khẩu"
              className="absolute right-3 top-3"
              onClick={() => show(!visible)}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
        </label>
        {notice && (
          <p role="status" className="accent">
            {notice}
          </p>
        )}
        <button className="primary w-full" disabled={busy}>
          {busy
            ? "…"
            : register
              ? vi
                ? "Đăng ký"
                : "Register"
              : vi
                ? "Đăng nhập"
                : "Sign in"}
        </button>
      </form>
      <p className="mt-5 text-center">
        {register
          ? vi
            ? "Đã có tài khoản?"
            : "Have an account?"
          : vi
            ? "Chưa có tài khoản?"
            : "New here?"}{" "}
        <button
          className="accent font-bold"
          disabled={busy}
          onClick={() => {
            show(false);
            setNotice("");
            setAuthModalMode(register ? "login" : "register");
          }}
        >
          {register
            ? vi
              ? "Đăng nhập"
              : "Sign in"
            : vi
              ? "Đăng ký"
              : "Register"}
        </button>
      </p>
    </Dialog>
  );
}
