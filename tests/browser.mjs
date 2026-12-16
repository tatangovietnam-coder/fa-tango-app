import { chromium } from "playwright-core";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite({ extensions: { pgcrypto } });
const one = async (s, args = []) =>
  Object.values((await db.query(s, args)).rows[0])[0];
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
try {
  await db.exec(`create role authenticated;create role anon;create role service_role;
create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql as $$ select current_setting('app.id')::uuid $$;`);
  await db.exec(readFileSync("supabase/ALL_IN_ONE_SETUP.sql", "utf8"));
  const people = {};
  for (const role of ["student", "teacher", "admin"]) {
    const email = role + "@example.invalid";
    const id = await one(
      `insert into auth.users values(gen_random_uuid(), $1,now(),'{"full_name":"Test User","phone":"0900000001","birthday":"1990-03-01"}') returning id`,
      [email],
    );
    people[email] = {
      id,
      email,
      role: "authenticated",
      user_metadata: {},
      app_metadata: {},
      aud: "authenticated",
    };
    await one("select set_config('app.id',$1,false)", [id]);
    await one("select tt_state()");
    await db.query("update profiles set role=$1 where id=$2", [role, id]);
  }
  await db.query(
    `insert into classes(title_vi,title_en,level,teacher_name,start_time,end_time,location) values('Test','Test','beginner','Teacher',now(),now()+interval '1 hour','Studio')`,
  );
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => d.accept());
  await page.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname;
    if (url.hostname === "127.0.0.1" && path !== "/api/concierge")
      return route.continue();
    if (path === "/api/concierge")
      return route.fulfill({ json: { fallback: true } });
    if (!url.hostname.endsWith(".supabase.co")) return route.abort();
    const args = req.postDataJSON() || {};
    let json;
    try {
      if (path === "/functions/v1/ta-register") {
        assert.equal(args.birthday, "02-29");
        assert.equal(args.role, undefined);
        if (args.email === "trial@example.invalid")
          return route.fulfill({
            status: 429,
            json: { code: "too_many_requests" },
          });
        return route.fulfill({ status: 201, json: { code: "created" } });
      }
      if (path.endsWith("/tt_update")) {
        await one("select tt_update($1,$2::jsonb)", [
          args.action,
          JSON.stringify(args.item),
        ]);
        return route.fulfill({ status: 204 });
      }
      if (path.includes("/auth/v1/token")) {
        const user = people[args.email];
        await one("select set_config('app.id',$1,false)", [user.id]);
        json = {
          access_token: "test",
          token_type: "bearer",
          expires_in: 3600,
          refresh_token: "local",
          user,
        };
      } else if (path.includes("/auth/v1/logout"))
        return route.fulfill({ status: 204 });
      else if (path.endsWith("/tt_state"))
        json = await one("select tt_state()");
      else if (path.endsWith("/tt_order"))
        json = await one("select tt_order($1,$2)", [args.plan, args.voucher]);
      else if (path.endsWith("/tt_review"))
        json = await one("select tt_review($1,$2,$3)", [
          args.order_id,
          args.accept,
          args.reference,
        ]);
      else if (path.endsWith("/tt_checkin"))
        json = await one("select tt_checkin($1,$2,$3)", [
          args.token,
          args.session_id,
          args.via,
        ]);
      else if (path.endsWith("/packages"))
        json = (await db.query("select * from packages order by sort_order"))
          .rows;
      else if (path.endsWith("/promotions"))
        json = (await db.query("select * from promotions")).rows;
      else if (path.endsWith("/studio_settings"))
        json = await one("select to_jsonb(s) from studio_settings s");
      else return route.abort();
      await route.fulfill({ json });
    } catch (e) {
      errors.push(e.message);
      await route.fulfill({ status: 400, json: { message: e.message } });
    }
  });
  const click = (label) =>
    page.getByText(label, { exact: true }).first().click();
  const login = async (role, checkout = false) => {
    if (checkout) {
      await page.locator(".plan").nth(1).getByRole("button").click();
      await page.locator("dialog").getByText("Đăng nhập").click();
    } else await page.locator(".login").click();
    await page.fill("input[name=email]", role + "@example.invalid");
    await page.fill("input[name=password]", "offline-only");
    await page.locator("dialog form button.primary").click();
    await page.locator(".dock").waitFor();
  };
  const logout = async () => {
    await page.locator("button:has(.avatar)").click();
    await click("Đăng xuất");
    await page.locator(".login").waitFor();
  };
  await page.goto("http://127.0.0.1:3000", { waitUntil: "networkidle" });
  await page.locator(".plan").first().getByRole("button").click();
  for (const [field, value] of Object.entries({
    name: "Test User",
    email: "trial@example.invalid",

    phone: "0900000000",
    password: "offline-only",
  }))
    await page.fill("dialog input[name=" + field + "]", value);
  await page.selectOption("select[name=birthMonth]", "02");
  assert.equal(await page.locator("select[name=birthDay] option").count(), 30);
  await page.selectOption("select[name=birthDay]", "29");
  await page.locator("dialog button[aria-label*='mật khẩu']").click();
  await page.locator("dialog form button.primary").click();
  await page.getByText(/Quá nhiều yêu cầu/).waitFor();
  assert.equal(
    await page.locator("dialog input[name=password]").getAttribute("type"),
    "password",
  );
  assert.equal(
    await page.locator("dialog input[name=email]").inputValue(),
    "trial@example.invalid",
  );
  await page.fill("input[name=email]", "student@example.invalid");
  await page.locator("dialog form button.primary").click();
  await page.getByText("Tạo đơn & lấy mã VietQR").waitFor();
  await page.keyboard.press("Escape");
  await logout();
  await login("student", true);
  await page.locator("dialog").getByText("BRINGFRIEND").click();
  await click("Tạo đơn & lấy mã VietQR");
  await page.locator("dialog").getByText("1.000.000 ₫").waitFor();
  await page.keyboard.press("Escape");
  await logout();
  await login("admin");
  await page.locator(".dock button").nth(2).click();
  await click("Quản lý gói");
  await click("Thêm gói mới");
  await page.fill("input[name=nameVi]", "Gói test");
  await page.fill("input[name=priceVnd]", "680000");
  await click("Lưu gói");
  await page.getByText("Gói test", { exact: true }).waitFor();
  await page
    .locator("article")
    .filter({ hasText: "Gói test" })
    .getByText("Chỉnh sửa")
    .click();
  await page.fill("input[name=nameVi]", "Gói 8 buổi");
  await page.fill("input[name=credits]", "8");
  await click("Lưu gói");
  await page.getByText("Gói 8 buổi", { exact: true }).waitFor();
  await click("Duyệt VietQR");
  await page.locator("article input").fill("TEST000001");
  await click("Xác nhận & cấp gói");
  await page.getByText(/Đã cấp gói/).waitFor();
  await logout();
  await login("teacher");
  await click("Quét QR");
  const code = await one(
    "select student_code from profiles where role='student'",
  );
  await page.locator(".panel input").fill(code);
  await click("Điểm danh thủ công");
  await page.getByText(/✓ Đã điểm danh/).waitFor();
  await logout();
  await login("student");
  await click("Thẻ QR");
  await page.getByText(/9 \/ 10 buổi còn lại/).waitFor();
  await logout();
  await login("admin");
  await page.locator(".dock button").nth(1).click();
  await page.locator("details summary").click();
  await page.getByText(/Thủ công/).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS: Chrome mobile, mocked auth, real PostgreSQL functions, checkout → review → teacher → student credits → admin attendance.",
  );
} finally {
  console.log(errors);
  await browser.close();
  await db.close();
}
