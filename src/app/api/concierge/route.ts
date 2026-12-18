export async function POST(request: Request) {
  const fallback = () => Response.json({ fallback: true });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return fallback();
  try {
    const input = await request.text();
    if (input.length > 12000) return fallback();
    const { lang, message, packagesSummary, offers, venue } = JSON.parse(input);
    if (typeof message !== "string" || message.length > 500) return fallback();
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        (process.env.GEMINI_MODEL || "gemini-2.5-flash") +
        ":generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text:
                  "Advise only about Ta.Tango Wednesday Practilonga, 20:00–23:00. Use the supplied catalog only. Fields are code,nameVi,nameEn,VND,days,credits (null unlimited),freeze days,suitable for. Duration starts at first attendance except COUPLE which is for one Leader and one Follower on the same selected evening, price for both. The buyer can register a guest with their name only (phone optional) or a member with a TT code or phone. Show one shared QR to staff after payment verification. Staff confirm each arrival separately. Never suggest promotional codes. The first_time category is one time only for new students. The last field is the category. Respond in " +
                  (lang === "vi" ? "Vietnamese" : "English") +
                  " in at most 3 sentences. Return JSON with reply and code of one recommended pass, or empty code.",
              },
            ],
          },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: JSON.stringify({
                    message,
                    packagesSummary,
                    offers,
                    venue,
                  }),
                },
              ],
            },
          ],
          generationConfig: { responseMimeType: "application/json" },
        }),
      },
    );
    if (!response.ok) return fallback();
    const result = JSON.parse(
      (await response.json()).candidates[0].content.parts[0].text,
    );
    return typeof result.reply === "string"
      ? Response.json({ reply: result.reply, code: result.code })
      : fallback();
  } catch {
    return fallback();
  }
}
