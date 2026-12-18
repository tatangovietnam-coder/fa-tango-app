import GuestReport from "./GuestReport";
import SheetSync from "./SheetSync";
import { useApp } from "@/context/AppContext";
import { day, stamp } from "@/lib/display";
function download(name: string, rows: unknown[][]) {
  const csv = rows
    .map((row) =>
      row
        .map(
          (value) =>
            '"' +
            String(value ?? "")
              .replace(/^([\s]*[=+@-])/, "'$1")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" }),
  );
  a.download = "ta-tango-" + name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export default function AdminCareRadar() {
  const { members, passes, attendanceLogs: logs, payments, vi } = useApp();
  return (
    <div className="space-y-4">
      <h2 className="display">{vi ? "Chăm sóc học viên" : "Member care"}</h2>
      <GuestReport />
      <SheetSync />
      <div className="flex flex-wrap gap-2">
        <button
          className="outlineBtn"
          onClick={() =>
            download("attendance", [
              [
                "Mã",
                "Họ tên",
                "Lớp",
                "Thời gian",
                "Gói",
                "ID thẻ",
                "Cách điểm danh",
                "Người ghi",
              ],
              ...logs.map((a) => [
                a.studentCode,
                a.studentName,
                a.classTitleVi,
                stamp(a.checkedInAt),
                a.noteVi,
                a.passId,
                a.method,
                a.teacher,
              ]),
            ])
          }
        >
          {vi ? "Điểm danh" : "Attendance"} CSV
        </button>
        <button
          className="outlineBtn"
          onClick={() =>
            download("orders", [
              [
                "Mã",
                "Họ tên",
                "Gói",
                "Số tiền",
                "Nội dung",
                "Ngày tạo",
                "Trạng thái",
                "Mã ngân hàng",
                "Xác minh",
                "Người duyệt",
                "ID thẻ",
              ],
              ...payments.map((o) => [
                o.studentCode,
                o.studentName,
                o.packageNameVi,
                o.amountVnd,
                o.transferCode,
                stamp(o.createdAt),
                o.status,
                o.bankRefCode,
                o.verificationMode,
                o.reviewer,
                passes.find((p) => p.paymentId === o.id)?.id,
              ]),
            ])
          }
        >
          {vi ? "Giao dịch" : "Orders"} CSV
        </button>
      </div>
      {members.map((m) => {
        const last = logs.find((a) => a.userId === m.id);
        const reasons = [
          passes.some(
            (p) =>
              p.userId === m.id &&
              p.status === "active" &&
              p.remainingCredits !== null &&
              p.remainingCredits <= 2,
          ) && (vi ? "Còn tối đa 2 buổi" : "Low credits"),
          last &&
            Date.now() - Date.parse(last.checkedInAt) > 14 * 86400000 &&
            (vi ? "Vắng hơn 14 ngày" : "Away for 14+ days"),
          m.birthday?.slice(-5, -3) === day().slice(5, 7) &&
            (vi ? "Tháng sinh nhật" : "Birthday month"),
        ].filter(Boolean);
        if (!reasons.length) return null;
        return (
          <div key={m.id} className="panel">
            <h3>
              {m.fullName} · {m.phone}
            </h3>
            <p>{reasons.join(" · ")}</p>
            <button
              className="accent underline"
              onClick={async (e) => {
                const btn = e.currentTarget;
                await navigator.clipboard.writeText(
                  vi
                    ? "Chào " +
                        m.fullName +
                        ", hẹn bạn tối thứ Tư này cùng Ta.Tango nhé!"
                    : "Hello " +
                        m.fullName +
                        ", see you on Wednesday at Ta.Tango!",
                );
                btn.innerText = vi ? "Đã sao chép" : "Copied";
              }}
            >
              {vi ? "Sao chép lời mời" : "Copy invitation"}
            </button>
          </div>
        );
      })}
    </div>
  );
}
