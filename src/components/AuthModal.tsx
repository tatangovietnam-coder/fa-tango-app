import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { day } from "@/lib/display";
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
          const info = {
            fullName: get("name").trim(),
            birthday: get("birthday"),
            phone: get("phone").replace(/[\s.-]/g, ""),
          };
          if (
            register &&
            (info.fullName.length < 2 ||
              !/^\+?\d{9,15}$/.test(info.phone) ||
              info.birthday >= day())
          )
            return setNotice(
              vi
                ? "Kiểm tra họ tên, số điện thoại và ngày sinh."
                : "Check your name, phone and birthday.",
            );
          show(false);
          setBusy(true);
          setNotice("");
          try {
            setNotice(
              await authenticate(
                get("email"),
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
          Email
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            placeholder="email@example.com"
          />
        </label>
        {register && (
          <>
            <label>
              {vi ? "Số điện thoại" : "Phone number"}
              <input
                type="tel"
                required
                autoComplete="tel"
                name="phone"
                placeholder="09xx xxx xxx"
              />
            </label>
            <label>
              {vi ? "Ngày sinh" : "Date of birth"}
              <input
                type="date"
                required
                min="1900-01-01"
                max={day()}
                name="birthday"
                autoComplete="bday"
              />
            </label>
          </>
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
