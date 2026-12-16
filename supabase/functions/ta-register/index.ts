import { createClient } from "npm:@supabase/supabase-js@2.120.1";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, authorization, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const response = (status: number, code: string) =>
  Response.json({code}, {status, headers});

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, {headers});
  if (request.method !== "POST") return response(405, "method");
  try {
    // Registration precedes a session. Accept only this project's public API keys.
    const apiKey = request.headers.get("apikey");
    const keys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}");
    if (!apiKey || !(Object.values(keys).includes(apiKey) ||
      apiKey === Deno.env.get("SUPABASE_ANON_KEY"))) return response(401, "project_key");
    if (Number(request.headers.get("content-length")) > 4096) return response(413, "size");
    const input = await request.json().catch(() => null);
    if (!input || !["email","password","fullName","phone","birthday"].every(k=>typeof input[k]==="string"))
      return response(400, "invalid");
    const {password, birthday, phone} = input;
    const email = input.email.trim().toLowerCase();
    const full_name = input.fullName.trim();
    const date = new Date("2000-" + birthday + "T00:00:00Z");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>254 ||
      full_name.length < 2 || full_name.length>120 || !/^\+?\d{9,15}$/.test(phone) ||
      !/^\d{2}-\d{2}$/.test(birthday) || !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(5,10)!==birthday) return response(400,"invalid");
    const encoder = new TextEncoder();
    if (password.trim().length < 8 || encoder.encode(password).length > 72)
      return response(422, "weak_password");
    const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
      JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default;
    const db = createClient(Deno.env.get("SUPABASE_URL")!, secret,
      {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    const ip = request.headers.get("cf-connecting-ip") ||
      request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret), {name:"HMAC",hash:"SHA-256"},false,["sign"]);
    const digest = await crypto.subtle.sign("HMAC",key,encoder.encode(ip));
    const bucket = [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
    const {data:allowed,error:limitError} = await db.rpc("tt_signup_slot",{bucket});
    if (limitError) return response(503,"registration_unavailable");
    if (!allowed) return response(429,"too_many_requests");
    // Only create new users. Never update an existing account or accept a role.
    const {data,error} = await db.auth.admin.createUser({
      email,password,email_confirm:true,user_metadata:{full_name,phone,birthday},
    });
    if (error) {
      const code = error.code || "";
      if (["email_exists","user_already_exists"].includes(code)) return response(409,"exists");
      if (code==="weak_password") return response(422,code);
      if (code==="email_address_invalid") return response(400,"invalid");
      return response(503,"registration_unavailable");
    }
    if (!data.user) return response(503,"registration_unavailable");
    return Response.json({code:"created",id:data.user.id},{status:201,headers});
  } catch {
    return response(503,"registration_unavailable");
  }
});
