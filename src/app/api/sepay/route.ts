import { createClient } from "@supabase/supabase-js";
import { bankEvent } from "@/lib/sepay";
export async function POST(request: Request) {
  const secret = process.env.SEPAY_WEBHOOK_SECRET,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY,
    url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const fail = (status: number) =>
    Response.json({ success: false }, { status });
  if (!secret || !key || !url) return fail(503);
  try {
    const event = bankEvent(await request.text(), request.headers, secret);
    if (!event) return fail(401);
    const db = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await db.rpc("tt_bank", event);
    if (error)
      return fail(error.code === "P0002" || error.code === "23505" ? 409 : 500);
    return Response.json({ success: true });
  } catch {
    return fail(400);
  }
}
