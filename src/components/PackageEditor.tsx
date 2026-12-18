import { useState } from "react";
import { Eye, EyeOff, Pencil, Plus } from "lucide-react";
import { useApp } from "@/context/AppContext";
import type { PackagePlan, PassCategory } from "@/lib/types";
import { money } from "@/lib/display";
import Dialog from "./Dialog";

export function PackageEditor() {
  const { packages, savePackage, togglePackageActive, vi } = useApp();
  const [draft, edit] = useState<Partial<PackagePlan> | null>(null);
  const [saving, wait] = useState(false),
    [note, notify] = useState("");
  const types: Record<PassCategory, string> = {
    session_pack: vi ? "Theo buổi" : "Session pack",
    single: vi ? "Vé lẻ" : "Single",
    first_time: vi ? "Vé lần đầu" : "First visit",
    unlimited: vi ? "Không giới hạn" : "Unlimited",
  };
  const change = (values: Partial<PackagePlan>) =>
    edit({ ...draft, ...values });
  const open = (next: Partial<PackagePlan>) => {
    notify("");
    edit(next);
  };
  const add = vi ? "Thêm gói mới" : "Add pass";
  return (
    <>
      <button
        className="primary w-full"
        onClick={() =>
          open({
            category: "session_pack",
            durationDays: 90,
            credits: 10,
            freezeDaysAllowed: 0,
            isActive: true,
          })
        }
      >
        <Plus size={17} />
        {add}
      </button>
      {!draft && note && (
        <p role="status" className="offerline">
          {note}
        </p>
      )}
      <div className="space-y-3">
        {packages.map((p) => (
          <article className="panel !p-4" key={p.id}>
            <div className="flex items-start justify-between gap-2">
              <h3>{vi ? p.nameVi : p.nameEn}</h3>
              <b className="accent shrink-0">{money(p.priceVnd)}</b>
            </div>
            <p className="muted mt-1">
              {p.credits === null
                ? types.unlimited
                : p.credits + (vi ? " buổi" : " visits")}{" "}
              · {p.durationDays} {vi ? "ngày" : "days"} · {p.code}
            </p>
            <div className="flex items-center gap-4 mt-3">
              <button className="outlineBtn !py-2" onClick={() => open(p)}>
                <Pencil size={15} />
                {vi ? "Chỉnh sửa" : "Edit"}
              </button>
              <button
                className="text-sm flex gap-2 items-center"
                disabled={saving}
                onClick={async () => {
                  wait(true);
                  notify("");
                  if (await togglePackageActive(p.id))
                    notify(
                      p.isActive
                        ? vi
                          ? "Đã ẩn gói."
                          : "Pass hidden."
                        : vi
                          ? "Đã mở bán gói."
                          : "Pass available.",
                    );
                  wait(false);
                }}
              >
                {p.isActive ? <Eye size={16} /> : <EyeOff size={16} />}
                {p.isActive
                  ? vi
                    ? "Đang bán · Ẩn gói"
                    : "On sale · Hide"
                  : vi
                    ? "Đang ẩn · Mở bán"
                    : "Hidden · Show"}
              </button>
            </div>
          </article>
        ))}
      </div>
      {draft && (
        <Dialog
          title={draft.id ? (vi ? "Chỉnh sửa gói" : "Edit pass") : add}
          close={() => {
            if (!saving) edit(null);
          }}
        >
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              const f = new FormData(e.currentTarget);
              const nameVi = String(f.get("nameVi")).trim();
              if (!nameVi)
                return notify(vi ? "Nhập tên gói." : "Provide a name.");
              const bestForVi = String(f.get("bestForVi")).trim();
              const item = {
                id: draft.id,
                category: draft.category,
                nameVi,
                nameEn: String(f.get("nameEn")).trim() || nameVi,
                bestForVi,
                bestForEn: String(f.get("bestForEn")).trim() || bestForVi,
                priceVnd: Number(f.get("priceVnd")),
                durationDays: Number(f.get("durationDays")),
                freezeDaysAllowed: Number(f.get("freezeDaysAllowed")),
                credits:
                  draft.category === "session_pack"
                    ? Number(f.get("credits"))
                    : draft.category === "unlimited"
                      ? null
                      : 1,
                sortOrder: Number(f.get("sortOrder")),
                badgeVi: String(f.get("badgeVi")).trim(),
                badgeEn: String(f.get("badgeEn")).trim(),
                isPopular: f.has("popular"),
                isActive: f.has("active"),
              };
              if (item.freezeDaysAllowed > item.durationDays)
                return notify(
                  vi
                    ? "Số ngày bảo lưu không được vượt thời hạn gói."
                    : "Freeze exceeds validity.",
                );
              wait(true);
              const ok = await savePackage(item);
              wait(false);
              if (ok) {
                edit(null);
                notify(vi ? "Đã lưu gói " + nameVi + "." : "Pass saved.");
              } else
                notify(
                  vi
                    ? "Chưa thể lưu. Kiểm tra thông tin rồi thử lại."
                    : "Unable to save. Check pass details.",
                );
            }}
          >
            <label>
              {vi ? "Tên gói" : "Pass name"}
              <input
                required
                maxLength={100}
                name="nameVi"
                defaultValue={draft.nameVi}
              />
            </label>
            <label>
              {vi ? "Tên tiếng Anh (tùy chọn)" : "English name (optional)"}
              <input
                maxLength={100}
                name="nameEn"
                defaultValue={draft.nameEn}
              />
            </label>
            <label>
              {vi ? "Loại gói" : "Type"}
              <select
                className="field"
                disabled={draft.code === "COUPLE"}
                value={draft.category}
                onChange={(e) =>
                  change({ category: e.target.value as PassCategory })
                }
              >
                {Object.entries(types).map(([value, title]) => (
                  <option key={value} value={value}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label>
                {vi ? "Giá bán (₫)" : "Price (VND)"}
                <input
                  type="number"
                  inputMode="numeric"
                  name="priceVnd"
                  min={1}
                  max={1000000000}
                  required
                  defaultValue={draft.priceVnd}
                />
              </label>
              {draft.category === "session_pack" ? (
                <label>
                  {vi ? "Số buổi" : "Visits"}
                  <input
                    type="number"
                    name="credits"
                    min={1}
                    max={10000}
                    required
                    defaultValue={draft.credits ?? 10}
                  />
                </label>
              ) : (
                <div className="self-end offerline">
                  {draft.category === "unlimited"
                    ? "∞"
                    : vi
                      ? "1 buổi"
                      : "1 visit"}
                </div>
              )}
              <label>
                {vi ? "Thời hạn (ngày)" : "Validity (days)"}
                <input
                  type="number"
                  name="durationDays"
                  readOnly={draft.code === "COUPLE"}
                  min={1}
                  max={3650}
                  required
                  defaultValue={draft.durationDays}
                />
              </label>
              <label>
                {vi ? "Bảo lưu (ngày)" : "Freeze (days)"}
                <input
                  type="number"
                  name="freezeDaysAllowed"
                  readOnly={draft.code === "COUPLE"}
                  min={0}
                  max={3650}
                  required
                  defaultValue={draft.freezeDaysAllowed}
                />
              </label>
            </div>
            <label>
              {vi ? "Mô tả" : "Description"}
              <input
                name="bestForVi"
                maxLength={360}
                defaultValue={draft.bestForVi}
              />
            </label>
            <label>
              {vi ? "Mô tả tiếng Anh" : "English description"}
              <input
                name="bestForEn"
                maxLength={360}
                defaultValue={draft.bestForEn}
              />
            </label>
            <label>
              {vi ? "Vị trí hiển thị" : "Display position"}
              <input
                type="number"
                name="sortOrder"
                required
                min={1}
                max={packages.length + (draft.id ? 0 : 1)}
                defaultValue={draft.sortOrder ?? packages.length + 1}
              />
            </label>
            <label>
              {vi ? "Nhãn nổi bật" : "Badge (VI)"}
              <input
                name="badgeVi"
                maxLength={36}
                defaultValue={draft.badgeVi ?? ""}
              />
            </label>
            <label>
              {vi ? "Nhãn tiếng Anh" : "Badge (EN)"}
              <input
                name="badgeEn"
                maxLength={36}
                defaultValue={draft.badgeEn ?? ""}
              />
            </label>
            <div className="flex gap-6">
              <label>
                <input
                  type="checkbox"
                  name="popular"
                  defaultChecked={draft.isPopular}
                />{" "}
                {vi ? "Phổ biến" : "Popular"}
              </label>
              <label>
                <input
                  type="checkbox"
                  name="active"
                  defaultChecked={draft.isActive}
                />{" "}
                {vi ? "Mở bán" : "On sale"}
              </label>
            </div>
            {draft.id && (
              <p className="muted">
                {vi
                  ? "Thay đổi chỉ áp dụng cho đơn mới. Các đơn đã tạo và thẻ đã mua giữ nguyên quyền lợi."
                  : "Only new orders change. Existing orders and passes retain their terms."}
              </p>
            )}
            {note && (
              <p role="status" className="accent">
                {note}
              </p>
            )}
            <button className="primary w-full" disabled={saving}>
              {saving ? "…" : vi ? "Lưu gói" : "Save pass"}
            </button>
          </form>
        </Dialog>
      )}
    </>
  );
}
