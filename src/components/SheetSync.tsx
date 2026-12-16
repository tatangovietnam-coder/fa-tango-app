import { useState } from "react";
import { ExternalLink, Copy } from "lucide-react";
import { useApp } from "@/context/AppContext";
export default function SheetSync() {
  const { vi, sheetConnect } = useApp();
  const [source, set] = useState(""),
    [busy, wait] = useState(false),
    [note, show] = useState("");
  async function setup(enable: boolean) {
    if (
      !confirm(
        enable
          ? vi
            ? "Tạo mã mới sẽ vô hiệu mã cũ. Chỉ dán mã vào Apps Script của bảng Ta.Tango."
            : "Replace the current key? Paste only into Ta.Tango Apps Script."
          : vi
            ? "Ngắt kết nối? Dữ liệu đã lưu trên Drive vẫn được giữ."
            : "Disconnect? Existing Drive data will remain.",
      )
    )
      return;
    wait(true);
    set("");
    show("");
    try {
      if (!enable) {
        await sheetConnect(false);
        show(
          vi
            ? "Đã ngắt quyền đọc. Hãy xóa trình kích hoạt trong Apps Script."
            : "Disconnected. Remove your Apps Script trigger.",
        );
        return;
      }
      const response = await fetch("/tatango-sync.gs.txt", {
        cache: "no-store",
      });
      const template = await response.text();
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
        anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!response.ok || !url || !anon || !template.includes("__SECRET__"))
        throw Error(vi ? "Không tải được mã mẫu." : "Could not load template.");
      const key = await sheetConnect(true);
      if (!key || key.length !== 72) throw Error("Invalid configuration");
      set(
        template
          .replace("__URL__", url)
          .replace("__PUBLIC__", anon)
          .replace("__SECRET__", key),
      );
    } catch (e) {
      show((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel space-y-3 text-sm">
      <a
        href="https://docs.google.com/spreadsheets/d/19KHErO2m6MO6Pj_yIXNpiqpfRSeL1F5XBmXInYkZBX8/edit"
        className="font-bold accent inline-flex items-center gap-2"
        target="_blank"
        rel="noopener noreferrer"
      >
        Dashboard Google Sheets <ExternalLink size={16} />
      </a>
      <details
        onToggle={(e) => {
          if (!e.currentTarget.open) {
            set("");
            show("");
          }
        }}
      >
        <summary className="cursor-pointer font-semibold">
          {vi ? "Thiết lập đồng bộ mỗi 5 phút" : "Set up five-minute sync"}
        </summary>
        <p className="my-3">
          {vi
            ? "Mở bảng trên máy tính → Tiện ích mở rộng → Apps Script. Dán mã bên dưới, lưu, chọn hàm caiDat rồi bấm Chạy và cấp quyền một lần. Kiểm tra giờ cập nhật ở ô D2."
            : "On desktop open Extensions → Apps Script. Paste the code, save, select caiDat, run and authorize once. Check D2 for updates."}
        </p>
        <p className="muted mb-3">
          {vi
            ? "Mã riêng tư cho phép đọc báo cáo. Không chia sẻ. Sửa dữ liệu trong app vì các trang chi tiết sẽ được ghi lại."
            : "Keep this read-only report key private. Edit source data only in the app."}
        </p>
        <div className="flex gap-2 flex-wrap">
          <button
            className="primary"
            disabled={busy}
            onClick={() => setup(true)}
          >
            {vi ? "Tạo mã Apps Script" : "Generate Apps Script"}
          </button>
          <button
            className="outlineBtn"
            disabled={busy}
            onClick={() => setup(false)}
          >
            {vi ? "Ngắt đồng bộ" : "Disconnect"}
          </button>
        </div>
        {source && (
          <>
            <textarea
              className="field mt-3 font-mono text-xs"
              readOnly
              spellCheck={false}
              rows={4}
              value={source}
              onFocus={(e) => e.target.select()}
              aria-label="Apps Script"
            />
            <button
              className="outlineBtn w-full"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(source);
                  show(vi ? "Đã sao chép mã." : "Copied.");
                } catch {
                  show(
                    vi
                      ? "Chọn toàn bộ mã và sao chép thủ công."
                      : "Select the code and copy manually.",
                  );
                }
              }}
            >
              <Copy size={16} />
              {vi ? "Sao chép toàn bộ mã" : "Copy script"}
            </button>
          </>
        )}
        {note && (
          <p role="status" className="offerline">
            {note}
          </p>
        )}
      </details>
    </section>
  );
}
