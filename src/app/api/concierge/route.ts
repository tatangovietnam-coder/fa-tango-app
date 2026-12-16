import { NextRequest, NextResponse } from "next/server";

/**
 * Layer 2 Optional Gemini API Free Tier Concierge Endpoint.
 * If GEMINI_API_KEY is configured in .env.local / Vercel env vars,
 * it answers freeform bilingual VI/EN questions using live package context.
 * Otherwise, returns { fallback: true } so the client uses Layer 1 (0đ built-in advisor).
 */
export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ fallback: true });
    }

    const { message, lang, packagesSummary, venue } = await req.json();

    const systemPrompt = `You are the friendly bilingual (Vietnamese & English) AI Concierge for "Wednesday Practilonga hosted by Fa TANGO" at ${venue} (8:00–11:00 PM every Wednesday).
Active packages:\n${packagesSummary}
Rules:
- Reply concisely in ${lang === "vi" ? "Vietnamese" : "English"}.
- Validity of all passes starts on the student's FIRST QR check-in.
- First-Time Pass (80,000 VND) is strictly 1x per newcomer.
- Six-Month Unlimited includes 1 free 2-week freeze.
- Recommend the most cost-effective pass based on attendance frequency.`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            { role: "user", parts: [{ text: `${systemPrompt}\n\nUser: ${message}` }] },
          ],
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json({ fallback: true });
    }

    const data = await res.json();
    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text || null;

    if (!reply) return NextResponse.json({ fallback: true });
    return NextResponse.json({ fallback: false, reply });
  } catch {
    return NextResponse.json({ fallback: true });
  }
}
