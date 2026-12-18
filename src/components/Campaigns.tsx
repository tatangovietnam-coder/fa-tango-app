import StudioLogo from "./StudioLogo";
import { useState, useEffect } from "react";
import {
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Maximize2,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { supabase } from "@/lib/supabase";
import type { Campaign } from "@/lib/types";
import { day } from "@/lib/display";
import Dialog from "./Dialog";

function useImage(b?: Campaign) {
  const [image, show] = useState<{ key: string; src: string }>();
  const key = b?.custom ? b.revision : "";
  useEffect(() => {
    let closed = false;
    if (key && supabase)
      void supabase.rpc("tt_art", { version_id: key }).then(({ data }) => {
        if (!closed && data) show({ key, src: data });
      });
    return () => {
      closed = true;
    };
  }, [key]);
  return key
    ? image?.key === key
      ? image.src
      : ""
    : b?.slot === "hero"
      ? "/launching.jpg"
      : "";
}
function count(id: string) {
  if (supabase) void supabase.rpc("tt_click", { banner_id: id }).then(() => {});
}
export function CampaignStrip({ slot }: { slot: Campaign["slot"] }) {
  const { banners, vi } = useApp(),
    [index, choose] = useState(0),
    [open, toggle] = useState(false);
  const date = day(),
    list = banners.filter(
      (b) =>
        b.slot === slot &&
        b.active &&
        (!b.begins || b.begins <= date) &&
        (!b.ends || b.ends >= date),
    );
  const active = index % Math.max(1, list.length),
    b = list[active],
    image = useImage(b),
    hero = slot === "hero";
  if (!b) return null;
  const inner = (
    <>
      {image && <img src={image} alt={b.title} />}
      <div>
        <StudioLogo />
        {b.tagline && <small>{b.tagline}</small>}
        {hero && !b.custom && /^Wednesday Practilonga$/i.test(b.title) ? (
          <span className="sr-only">{b.title}</span>
        ) : (
          <strong>{b.title}</strong>
        )}
        <span>
          {b.link ? (
            <>
              {vi ? "Khám phá" : "Explore"} <ExternalLink size={15} />
            </>
          ) : (
            <>
              View full flyer <Maximize2 size={14} />
            </>
          )}
        </span>
      </div>
    </>
  );
  return (
    <section className={"campaign " + (hero ? "event" : "partner")}>
      {b.link ? (
        <a
          target="_blank"
          rel="noopener noreferrer"
          href={b.link}
          onClick={() => count(b.id)}
        >
          {inner}
        </a>
      ) : (
        <button
          onClick={() => {
            count(b.id);
            toggle(true);
          }}
        >
          {inner}
        </button>
      )}
      {list.length > 1 && (
        <div className="flex justify-center items-center gap-4 text-sm">
          <button
            className="icon"
            aria-label="Trước"
            onClick={() => choose((active + list.length - 1) % list.length)}
          >
            <ChevronLeft />
          </button>
          {active + 1} / {list.length}
          <button
            className="icon"
            aria-label="Sau"
            onClick={() => choose(active + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
      {open && (
        <Dialog title={b.title} close={() => toggle(false)}>
          {image && <img src={image} alt={b.title} className="w-full" />}
        </Dialog>
      )}
    </section>
  );
}

export function BannerManager() {
  const { vi, banners, saveCampaign } = useApp();
  const [draft, edit] = useState<Partial<Campaign> | null>(null),
    [busy, wait] = useState(false),
    [note, tell] = useState("");
  const old = useImage(draft?.id ? (draft as Campaign) : undefined);
  function open(item: Partial<Campaign>) {
    tell("");
    edit(item);
  }
  return (
    <section className="space-y-3">
      <h3 className="font-bold">{vi ? "Quản lý banner" : "Manage banners"}</h3>
      <button
        className="primary w-full"
        onClick={() =>
          open({ slot: "partner", position: banners.length + 1, active: true })
        }
      >
        {vi ? "Thêm banner" : "New banner"}
      </button>
      {!draft && note && (
        <p role="status" className="offerline">
          {note}
        </p>
      )}
      {banners.map((b) => (
        <article key={b.id} className="panel space-y-2">
          <b>{b.title}</b>
          <p className="muted">
            {b.slot === "hero"
              ? vi
                ? "Đầu trang"
                : "Top"
              : vi
                ? "Đối tác"
                : "Partner"}{" "}
            · #{b.position} · {b.clicks} {vi ? "lượt bấm" : "clicks"} ·{" "}
            {!b.active
              ? vi
                ? "Đã ẩn"
                : "Hidden"
              : b.begins && b.begins > day()
                ? vi
                  ? "Sắp chạy"
                  : "Upcoming"
                : b.ends && b.ends < day()
                  ? vi
                    ? "Đã kết thúc"
                    : "Ended"
                  : vi
                    ? "Đang hiện"
                    : "Live"}
          </p>
          <button className="outlineBtn" onClick={() => open(b)}>
            {vi ? "Chỉnh sửa banner" : "Edit banner"}
          </button>
        </article>
      ))}
      {draft && (
        <Dialog
          title={vi ? "Banner" : "Banner"}
          close={() => {
            if (!busy) {
              edit(null);
              tell("");
            }
          }}
        >
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              const f = new FormData(e.currentTarget),
                s = (key: string) => String(f.get(key) || "").trim(),
                file = f.get("photo") as File;
              wait(true);
              tell("");
              try {
                const item: Partial<Campaign> & { picture?: string | null } = {
                  ...draft,
                  title: s("title"),
                  tagline: s("tagline"),
                  link: s("link"),
                  position: Number(s("position")),
                  active: f.has("active"),
                  begins: s("begins"),
                  ends: s("ends"),
                };
                if (item.ends && item.begins && item.begins > item.ends)
                  throw Error(
                    vi ? "Kiểm tra lại khoảng ngày." : "Check the dates.",
                  );
                if (f.has("reset")) item.picture = null;
                if (file?.size) {
                  if (
                    !["image/jpeg", "image/png", "image/webp"].includes(
                      file.type,
                    ) ||
                    file.size > 740000
                  )
                    throw Error(
                      vi
                        ? "Chọn JPG, PNG hoặc WebP tối đa 740 KB."
                        : "Choose a JPG, PNG or WebP up to 740 KB.",
                    );
                  item.picture = await new Promise<string>(
                    (resolve, reject) => {
                      const r = new FileReader();
                      r.onload = () => resolve(String(r.result));
                      r.onerror = () => reject(Error("Image error"));
                      r.readAsDataURL(file);
                    },
                  );
                  const check = new Image();
                  check.src = item.picture;
                  await check.decode();
                }
                await saveCampaign(item);
                edit(null);
                tell(vi ? "Đã lưu banner." : "Banner saved.");
              } catch (err) {
                tell((err as Error).message);
              } finally {
                wait(false);
              }
            }}
          >
            <label>
              {vi ? "Vị trí" : "Placement"}
              <select
                className="field"
                value={draft.slot}
                onChange={(e) =>
                  edit({ ...draft, slot: e.target.value as Campaign["slot"] })
                }
              >
                <option value="hero">{vi ? "Đầu trang" : "Top"}</option>
                <option value="partner">
                  {vi ? "Sau hai gói đầu" : "After first two passes"}
                </option>
              </select>
            </label>
            <label>
              {vi ? "Tiêu đề" : "Headline"}
              <input
                required
                name="title"
                maxLength={90}
                defaultValue={draft.title}
              />
            </label>
            <label>
              {vi ? "Dòng giới thiệu" : "Tagline"}
              <input
                name="tagline"
                maxLength={120}
                defaultValue={draft.tagline}
              />
            </label>
            <label>
              {vi ? "Liên kết HTTPS" : "HTTPS link"}
              <input
                type="url"
                pattern="https://.+"
                placeholder="https://…"
                required={draft.slot === "partner"}
                name="link"
                defaultValue={draft.link || ""}
              />
            </label>
            {old && <img className="max-h-36" src={old} alt="" />}
            <label>
              {vi ? "Ảnh mới" : "Upload"} · JPG, PNG, WebP ≤ 740 KB
              <input
                name="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
              />
            </label>
            {draft.custom && (
              <label className="flex gap-2">
                <input name="reset" type="checkbox" />
                {vi ? "Bỏ ảnh đã tải" : "Remove custom image"}
              </label>
            )}
            <div className="grid grid-cols-2 gap-2">
              <label>
                {vi ? "Bắt đầu" : "Start"}
                <input
                  name="begins"
                  type="date"
                  defaultValue={draft.begins || ""}
                />
              </label>
              <label>
                {vi ? "Kết thúc" : "End"}
                <input
                  name="ends"
                  type="date"
                  defaultValue={draft.ends || ""}
                />
              </label>
            </div>
            <label>
              {vi ? "Thứ tự" : "Position"}
              <input
                name="position"
                type="number"
                min="1"
                max="999"
                required
                defaultValue={draft.position}
              />
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                name="active"
                defaultChecked={draft.active}
              />
              {vi ? "Cho phép hiển thị" : "Enabled"}
            </label>
            {note && <p role="alert">{note}</p>}
            <button className="primary w-full" disabled={busy}>
              {vi ? "Lưu banner" : "Save banner"}
            </button>
          </form>
        </Dialog>
      )}
    </section>
  );
}
