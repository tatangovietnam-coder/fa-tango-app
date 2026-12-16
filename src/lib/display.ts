import type { PackagePlan, PromotionOffer } from "./types";
export const zone = "Asia/Ho_Chi_Minh";
export const day = (date = new Date()) =>
  date.toLocaleDateString("sv-SE", { timeZone: zone });
export const stamp = (s: string) =>
  new Date(s).toLocaleString("vi-VN", {
    timeZone: zone,
    dateStyle: "short",
    timeStyle: "short",
  });
export const money = (n: number) => n.toLocaleString("vi-VN") + " ₫";
export const status = (s: string, vi: boolean) =>
  (
    ({
      pending_activation: vi ? "Chờ buổi đầu" : "Awaiting first visit",
      active: vi ? "Đang dùng" : "Active",
      frozen: vi ? "Bảo lưu" : "Frozen",
      expired: vi ? "Hết hạn" : "Expired",
      exhausted: vi ? "Hết buổi" : "Used up",
      approved: vi ? "Đã cấp gói" : "Issued",
      pending: vi ? "Chờ đối soát" : "Pending",
      rejected: vi ? "Từ chối" : "Rejected",
    }) as Record<string, string>
  )[s] || s;
export function eligible(p: PackagePlan, v: PromotionOffer, birthday?: string) {
  if (!v.isActive || v.validUntil < day()) return false;
  if (v.code === "BRINGFRIEND")
    return (
      p.category === "unlimited" ||
      (p.category === "session_pack" && (p.credits ?? 0) >= 10)
    );
  if (v.code === "TANGOBDAY" && birthday?.slice(-5,-3) !== day().slice(5, 7))
    return false;
  return v.discountType !== "bonus_session" || p.credits !== null;
}
export function camel(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(camel);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [
      k.replace(/_([a-z])/g, (_, c) => c.toUpperCase()),
      camel(v),
    ]),
  );
}
