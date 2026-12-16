import { useState } from "react";
import { useApp } from "@/context/AppContext";
import { UserCog } from "lucide-react";

export default function StaffAccess() {
  const { vi, t, members, staff, setStaffRole } = useApp();
  const [open, toggle] = useState(false),
    [q, search] = useState(""),
    [busy, wait] = useState(false),
    [msg, show] = useState("");
  const key = q.trim().toLowerCase();
  const results =
    key.length >= 2
      ? members
          .filter((m) =>
            [m.fullName, m.studentCode, m.email].some((x) =>
              x?.toLowerCase().includes(key),
            ),
          )
          .slice(0, 8)
      : [];
  return (
    <section className="panel space-y-3">
      <button
        className="w-full flex gap-2 items-center font-bold accent"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <UserCog size={21} />
        {vi ? "Quản lý nhân viên" : "Manage staff"} · {staff.length}
        <span className="ml-auto">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <>
          <p className="muted text-sm">
            {vi
              ? "Nhân viên đăng ký như học viên. Đối chiếu mã trên thẻ trực tiếp với họ trước khi cấp quyền. Email đăng ký chưa được xác minh."
              : "Ask staff to register first. Verify their member code in person. Email addresses are unverified."}
          </p>
          <p className="text-sm">
            {vi
              ? "Tiếp tân điểm danh các lớp hôm nay. Giáo viên có thêm quyền nhận xét và ôn bài cho lớp phụ trách. Cả hai không duyệt giao dịch."
              : "Reception checks in today’s classes. Teachers also manage evaluations and recaps. Neither role approves payments."}
          </p>
          <input
            className="field"
            placeholder={
              vi
                ? "Tìm tài khoản theo mã, tên hoặc email"
                : "Member code, name or email"
            }
            value={q}
            onChange={(e) => {
              search(e.target.value);
              show("");
            }}
          />
          {key.length >= 2 && !results.length && (
            <p className="muted">
              {vi ? "Không có học viên phù hợp." : "No matching student."}
            </p>
          )}
          {msg && (
            <p role="status" className="offerline">
              {msg}
            </p>
          )}
          {[...results, ...staff].map((m) => {
            const role = m.role || "student";
            return (
              <div
                data-staff-account={m.id}
                className="border-t pt-3 space-y-2 text-sm"
                key={m.id}
              >
                <b>
                  {m.fullName} · {t.roles[role]}
                </b>
                <p className="muted break-all">
                  {m.studentCode} · {m.email}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(["reception", "teacher", "student"] as const)
                    .filter((r) => r !== role)
                    .map((r) => (
                      <button
                        key={r}
                        className="outlineBtn flex-1"
                        disabled={busy}
                        onClick={async () => {
                          if (
                            !window.confirm(
                              m.fullName +
                                " · " +
                                m.studentCode +
                                "\n" +
                                t.roles[role] +
                                " → " +
                                t.roles[r] +
                                "?",
                            )
                          )
                            return;
                          wait(true);
                          show("");
                          try {
                            await setStaffRole(m.id, role, r);
                            search("");
                            show(m.fullName + " → " + t.roles[r]);
                          } catch (e) {
                            show((e as Error).message);
                          } finally {
                            wait(false);
                          }
                        }}
                      >
                        {r === "student"
                          ? vi
                            ? "Thu hồi quyền"
                            : "Revoke"
                          : t.roles[r]}
                      </button>
                    ))}
                </div>
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}
