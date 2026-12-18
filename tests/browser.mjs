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
  await db.exec(readFileSync("supabase/attendance_staff.sql", "utf8"));
  await db.exec(readFileSync("supabase/sheets.sql", "utf8"));
  await db.exec(
    "update packages set price_vnd=1100000,effective_rate_vnd=110000 where code='PACK10';update packages set price_vnd=1200000,effective_rate_vnd=92308 where code='UNL3M';update packages set price_vnd=1800000,effective_rate_vnd=90000 where code='PACK20';update packages set price_vnd=1990000,effective_rate_vnd=76538 where code='UNL6M'",
  );
  await db.exec(readFileSync("supabase/practilonga.sql", "utf8"));
  await db.exec(readFileSync("supabase/guest_tickets.sql", "utf8"));
  const people = {};
  for (const role of ["student", "teacher", "admin", "desk"]) {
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
    await db.query("update profiles set role=$1 where id=$2", [
      role === "desk" ? "student" : role,
      id,
    ]);
  }
  await db.query(
    `insert into classes(title_vi,title_en,level,teacher_name,start_time,end_time,location) values('Test','Test','beginner','Teacher',now(),now()+interval '1 hour','Studio')`,
  );
  const origin =
    "http://127.0.0.1:" + Number(process.env.TATANGO_TEST_PORT || 3000);
  const page = await browser.newPage({
    serviceWorkers: "block",
    viewport: { width: 390, height: 844 },
  });
  page.setDefaultTimeout(5000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => d.accept());
  await page.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname;
    if (url.origin === origin && path !== "/api/concierge")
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
      else if (path.endsWith("/tt_ads")) json = await one("select tt_ads()");
      else if (path.endsWith("/tt_click")) {
        await one("select tt_click($1)", [args.banner_id]);
        return route.fulfill({ status: 204 });
      } else if (path.endsWith("/tt_pair_order"))
        json = await one("select tt_pair_order($1,$2,$3)", [
          args.partner,
          args.session_id,
          args.side,
        ]);
      else if (path.endsWith("/tt_guest_order"))
        json = await one("select tt_guest_order($1,$2,$3,$4)", [
          args.guest_name,
          args.guest_phone,
          args.session_id,
          args.side,
        ]);
      else if (path.endsWith("/tt_pair_checkin"))
        json = await one("select tt_pair_checkin($1,$2,$3,$4)", [
          args.ticket,
          args.session_id,
          args.buyer_present,
          args.partner_present,
        ]);
      else if (path.endsWith("/tt_save_ad")) {
        await one("select tt_save_ad($1)", [JSON.stringify(args.item)]);
        return route.fulfill({ status: 204 });
      } else if (path.endsWith("/tt_adjust")) {
        await one("select tt_adjust($1,$2,$3,$4,$5,$6)", [
          args.request_id,
          args.action_name,
          args.target_id,
          args.quantity,
          args.note,
          args.expected,
        ]);
        return route.fulfill({ status: 204 });
      } else if (path.endsWith("/tt_order"))
        json = await one("select tt_order($1,$2)", [args.plan, args.voucher]);
      else if (path.endsWith("/tt_review_amount"))
        json = await one("select tt_review_amount($1,$2,$3,$4)", [
          args.order_id,
          args.accept,
          args.reference,
          args.expected,
        ]);
      else if (path.endsWith("/tt_sheet_connect"))
        json = await one("select tt_sheet_connect($1)", [args.enabled]);
      else if (path.endsWith("/tt_staff")) {
        await one("select tt_staff($1,$2,$3)", [
          args.member_id,
          args.expected,
          args.desired,
        ]);
        return route.fulfill({ status: 204 });
      } else if (path.endsWith("/tt_class_code"))
        json = await one("select tt_class_code($1)", [args.session_id]);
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
      await page.locator("[data-plan=PACK10]").getByRole("button").click();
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
  await page.goto(origin, { waitUntil: "networkidle" });
  assert.deepEqual(
    await page
      .locator(".plan")
      .evaluateAll((els) => els.map((el) => el.dataset.plan)),
    [
      "UNL3M",
      "PACK20",
      "PACK15",
      "PACK10",
      "WALKIN",
      "FIRST80",
      "COUPLE",
      "UNL6M",
    ],
  );
  assert.equal(
    await page.locator(".partner a").getAttribute("href"),
    "https://ochoshoes.com/",
  );
  if (process.env.TANGO_PREVIEW)
    await page.screenshot({ path: process.env.TANGO_PREVIEW + "/guest.png" });
  const pairTitle = page.locator("[data-plan=COUPLE] h3");
  const switchLang = page.getByRole("button", { name: "VI / EN" });
  assert.equal(await pairTitle.innerText(), "Vé đôi");
  await switchLang.click();
  assert.equal(await pairTitle.innerText(), "2 to Tango");
  await switchLang.click();
  await page.locator(".pickPass").click();
  await click("Tôi đi cùng bạn nhảy");
  await page.locator("dialog h3").filter({ hasText: "Vé đôi" }).waitFor();
  await page.keyboard.press("Escape");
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
  assert.equal(await page.locator("dialog input").count(), 0);
  await click("Tạo đơn & lấy mã VietQR");
  await page
    .locator("dialog .text-2xl")
    .filter({ hasText: "1.100.000 ₫" })
    .waitFor();
  await page.keyboard.press("Escape");
  await logout();
  await login("admin");
  await page.locator(".dock button").nth(2).click();
  await click("Banner");
  await page.getByText("OCHO SHOES", { exact: true }).waitFor();
  await click("Thêm banner");
  await page.fill("dialog input[name=title]", "Campaign test");
  await page.fill("dialog input[name=link]", "https://example.invalid/");
  await click("Lưu banner");
  await page.getByText("Campaign test", { exact: true }).waitFor();
  await click("Ưu đãi");
  await page.getByText("Ưu đãi thủ công").waitFor();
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
  assert.equal(await page.locator(".dock").getByText("Nhận xét").count(), 0);
  await page.locator(".dock .checkTab").click();
  const code = await one(
    "select student_code from profiles where id=(select id from auth.users where email='student@example.invalid')",
  );
  await page.locator(".panel input").fill(code);
  await click("Điểm danh thủ công");
  await page.getByText(/✓ Đã điểm danh/).waitFor();
  await logout();
  await login("student");
  if (process.env.TANGO_PREVIEW)
    await page.screenshot({ path: process.env.TANGO_PREVIEW + "/member.png" });
  await page.locator(".dock .checkTab").click();
  await page.getByText(/9 \/ 10 buổi còn lại/).waitFor();
  await logout();
  await login("admin");
  await page.locator(".dock button").nth(1).click();
  await page.locator("details summary").filter({ hasText: code }).click();
  await page.getByText(/Thủ công/).waitFor();
  await db.exec(
    "insert into classes(title_vi,title_en,level,teacher_name,start_time,end_time,location) values('Lớp QR','QR','beginner','Teacher',now()+interval '1 minute',now()+interval '60 minutes','Studio')",
  );
  await page.getByText(/Quản lý nhân viên/).click();
  await page
    .getByPlaceholder("Tìm tài khoản theo mã, tên hoặc email")
    .fill("desk@example.invalid");
  await page
    .locator("[data-staff-account]")
    .filter({ hasText: "desk@example.invalid" })
    .getByRole("button", { name: "Tiếp tân", exact: true })
    .click();
  await page.getByText(/→ Tiếp tân/).waitFor();
  await logout();
  await login("desk");
  await page.locator(".dock .checkTab").click();
  await page.getByLabel("Lớp", { exact: true }).selectOption({ index: 1 });
  await click("Hiện QR cho học viên tự quét");
  const svg = await page
    .locator("svg[height='340']")
    .evaluate((el) => new XMLSerializer().serializeToString(el));
  await logout();
  await login("student");
  await page.locator(".dock .checkTab").click();
  // Feed the actual class SVG to the camera decoder using a local video stream.
  const feedCamera = (svg) =>
    page.evaluate(async (svg) => {
      const c = document.createElement("canvas");
      c.width = c.height = 640;
      const img = new Image();
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      await img.decode();
      const g = c.getContext("2d");
      navigator.mediaDevices.getUserMedia = async () => {
        const stream = c.captureStream(12);
        const clock = setInterval(() => {
          if (!stream.active) {
            clearInterval(clock);
            return;
          }
          g.fillStyle = "#fff";
          g.fillRect(0, 0, 640, 640);
          g.drawImage(img, 65, 65, 510, 510);
        }, 100);
        return stream;
      };
    }, svg);
  await feedCamera(svg);
  await click("Quét mã lớp");
  await page
    .getByText("Xác nhận điểm danh", { exact: true })
    .click({ timeout: 15000 })
    .catch(async (e) => {
      console.log(await page.locator("main").innerText({ timeout: 1000 }));
      throw e;
    });
  await page.getByText(/8 \/ 10 buổi còn lại/).waitFor();
  await logout();
  await login("admin");
  await page.locator(".dock button").nth(1).click();
  await page.getByText(/Quản lý nhân viên/).click();
  await page
    .locator("[data-staff-account]")
    .filter({ hasText: "desk@example.invalid" })
    .getByText("Thu hồi quyền")
    .click();
  await page.getByText(/→ Học viên/).waitFor();
  await click("Chăm sóc");
  await click("Thiết lập đồng bộ mỗi 5 phút");
  await click("Tạo mã Apps Script");
  const template = await page
    .locator('textarea[aria-label="Apps Script"]')
    .inputValue();
  assert.ok(!/__SECRET__|__PUBLIC__|__URL__/.test(template));
  assert.ok(template.includes("everyMinutes(5)"));
  await click("Ngắt đồng bộ");
  await page.getByText(/Đã ngắt quyền đọc/).waitFor();
  await logout();
  const partner = await one(
    "select student_code from profiles where id=(select id from auth.users where email='desk@example.invalid')",
  );
  await db.exec(
    "insert into classes(title_vi,title_en,level,teacher_name,start_time,end_time,location,class_type) values('Couple','Couple','beginner','Host',now()+interval '1 day',now()+interval '1 day 2 hours','Studio','practilonga')",
  );
  await login("student");
  await page.locator("[data-plan=COUPLE] button").click();
  await page.locator("dialog select").first().selectOption({ index: 1 });
  await page.locator("dialog input").fill(partner);
  await click("Tạo đơn & lấy mã VietQR");
  await page
    .locator("dialog .text-2xl")
    .filter({ hasText: "220.000 ₫" })
    .waitFor();
  await page.keyboard.press("Escape");
  await logout();
  await login("admin");
  await page.locator(".dock button").nth(2).click();
  await click("Ưu đãi");
  const form = page.locator("form.panel");
  await form
    .locator("select")
    .nth(0)
    .selectOption(people["student@example.invalid"].id);
  await form.locator("select").nth(2).selectOption({ index: 1 });
  await form.locator("input[name=amount]").fill("10000");
  await form.locator("input[name=reason]").fill("Test discount");
  await click("Xác nhận ưu đãi");
  await page.getByText("Đã ghi nhận ưu đãi.").waitFor();
  await click("Duyệt VietQR");
  await page.getByText("210.000 ₫", { exact: true }).waitFor();
  await logout();
  const guestNight = await one(
    "insert into classes(title_vi,title_en,level,teacher_name,start_time,end_time,location,class_type) values('Guest night','Guest night','beginner','Host',now(),now()+interval '1 hour','Studio','practilonga') returning id",
  );
  await login("desk");
  await page.locator("[data-plan=COUPLE] button").click();
  await page.locator("dialog select").first().selectOption(guestNight);
  await click("Khách mời");
  assert.equal(
    await page.locator("dialog [aria-pressed=true]").innerText(),
    "Khách mời",
  );
  await page.getByLabel("Họ tên khách mời").fill("Minh Anh");
  if (process.env.TANGO_PREVIEW)
    await page.screenshot({
      path: process.env.TANGO_PREVIEW + "/guestorder.png",
    });
  await click("Tạo đơn & lấy mã VietQR");
  await page
    .locator("dialog .text-2xl")
    .filter({ hasText: "220.000 ₫" })
    .waitFor();
  await page.keyboard.press("Escape");
  await logout();
  await login("admin");
  const guestId = await one("select payment_id from tt_pair_guests");
  await one("select tt_review_amount($1,true,'GUEST12345',220000)", [guestId]);
  await logout();
  await login("desk");
  await page.locator(".dock .checkTab").click();
  const pairSvg = await page
    .locator("[data-pair-ticket] svg")
    .evaluate((el) => new XMLSerializer().serializeToString(el));
  await logout();
  await login("teacher");
  await page.locator(".dock .checkTab").click();
  await page.getByLabel("Lớp", { exact: true }).selectOption(guestNight);
  await feedCamera(pairSvg);
  await click("Quét mã QR");
  await page.locator("dialog .pairSeats").waitFor({ timeout: 15000 });
  const seats = page.locator("dialog input[type=checkbox]");
  await seats.nth(1).check();
  assert.equal(await seats.first().isChecked(), false);
  if (process.env.TANGO_PREVIEW)
    await page.screenshot({
      path: process.env.TANGO_PREVIEW + "/pairdesk.png",
    });
  await click("Xác nhận điểm danh (1)");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await page.getByRole("button").filter({ hasText: "Minh Anh" }).click();
  assert.equal(await seats.nth(1).isDisabled(), true);
  await seats.first().check();
  await click("Xác nhận điểm danh (1)");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await page.getByText(/Đã điểm danh · 2/).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS: Chrome mobile, mocked auth, real PostgreSQL functions, checkout → review → teacher → student credits → admin attendance, reception, rotating QR, self check-in and Sheets key rotation.",
  );
} finally {
  console.log(errors);
  await browser.close();
  await db.close();
}
