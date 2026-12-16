// Compact bilingual nearest-centroid classifier. Terms and adjacent word pairs
// keep common phrases ("lần đầu", "mỗi tuần") together even without accents.
const examples = {
  first: [
    "lần đầu đến đây",
    "người mới bắt đầu",
    "tôi muốn thử tango",
    "chưa từng học nhảy",
    "first visit",
    "new to tango",
    "try dancing",
  ],
  single: [
    "thỉnh thoảng đi một buổi",
    "chỉ ghé một lần",
    "vé lẻ",
    "ít đi nhảy",
    "just one evening",
    "walk in",
    "occasionally",
  ],
  session_pack: [
    "hay đi công tác",
    "tôi bận cần lịch linh hoạt",
    "tập theo buổi",
    "vài lần một tháng",
    "busy schedule",
    "travel often",
    "flexible pack",
  ],
  unlimited: [
    "hàng tuần",
    "hằng tuần",
    "mỗi thứ tư",
    "tối nào cũng đến",
    "không giới hạn",
    "every wednesday",
    "weekly",
    "unlimited",
  ],
  promo: [
    "ưu đãi",
    "khuyến mãi",
    "giảm giá",
    "sinh nhật",
    "voucher",
    "promotion discount",
    "birthday gift",
    "offers",
  ],
  venue: [
    "địa chỉ",
    "mấy giờ",
    "ở đâu",
    "lịch học",
    "địa điểm",
    "time and location",
    "when",
    "where",
  ],
};
function terms(input: string) {
  const words =
    input
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replaceAll("đ", "d")
      .match(/[a-z0-9]+/g) ?? [];
  return [...words, ...words.slice(1).map((word, i) => words[i] + " " + word)];
}
const model = Object.entries(examples).map(([intent, texts]) => {
  const vector = new Map<string, number>();
  for (const word of texts.flatMap(terms))
    vector.set(word, (vector.get(word) ?? 0) + 1);
  return { intent, vector, norm: Math.hypot(...vector.values()) };
});
export function intentOf(input: string) {
  const words = terms(input);
  let best = 0.16,
    match = "";
  for (const { intent, vector, norm } of model) {
    const score =
      words.reduce(
        (sum, w) => sum + (vector.get(w) ?? 0) * (w.includes(" ") ? 3 : 1),
        0,
      ) /
      (norm * Math.sqrt(words.length));
    if (score > best) {
      match = intent;
      best = score;
    }
  }
  return match;
}
