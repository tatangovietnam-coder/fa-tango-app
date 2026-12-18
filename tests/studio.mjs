import { intentOf } from "../src/lib/advisor.ts";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { bankEvent } from "../src/lib/sepay.ts";
import { setPromoExpiry } from "./promotions.mjs";
const db = new PGlite({ extensions: { pgcrypto } });
const query = async (sql, args = []) => (await db.query(sql, args)).rows[0];
const val = async (sql, args) => Object.values(await query(sql, args))[0];
const signIn = async (id) => val("select set_config('app.id',$1,false)", [id]);
const state = () => val("select tt_state()");
const file = (name) => readFileSync("supabase/" + name + ".sql", "utf8");
try {
  await db.exec(`create role authenticated;create role anon;create role service_role;
create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql as $$ select current_setting('app.id')::uuid $$;`);
  assert.equal(intentOf("lan dau den day"), "first");
  assert.equal(intentOf("tôi thường đi công tác"), "session_pack");
  assert.equal(intentOf("moi thu tu"), "unlimited");
  assert.equal(intentOf("birthday gift"), "promo");
  await db.exec(file("ALL_IN_ONE_SETUP"));
  await db.exec(file("registration_catalog"));
  await db.exec(file("attendance_staff"));
  await db.exec(file("sheets"));
  await setPromoExpiry(db, -1);
  let ids = [];
  for (const role of ["student", "teacher", "admin", "student"]) {
    const id = await val(
      `insert into auth.users values(gen_random_uuid(), 'test@example.org',null,'{"full_name":"Test User","phone":"0900000001","birthday":"02-29","role":"admin"}') returning id`,
    );
    ids.push(id);
    await signIn(id);
    assert.equal((await state()).currentUser.role, "student");
    assert.equal((await state()).currentUser.birthday, "02-29");
    await query("update profiles set role=$1 where id=$2", [role, id]);
  }
  const [student, teacher, admin, other] = ids;
  await query(
    "insert into tt_staff_invites values('test@example.org','teacher')",
  );
  await signIn(other);
  assert.equal((await state()).currentUser.role, "student");
  await signIn(teacher);
  await query("update profiles set role='student' where id=$1", [teacher]);
  await query("update auth.users set email_confirmed_at=now() where id=$1", [
    teacher,
  ]);
  assert.equal((await state()).currentUser.role, "student");
  await query("update profiles set role='teacher' where id=$1", [teacher]);
  const cls = await val(
    `insert into classes(title_vi,title_en,level,teacher_name,start_time,end_time,location) values('Test','Test','beginner','Teacher',now(),now()+interval '1 hour','Studio') returning id`,
  );
  await signIn(student);
  assert.equal((await state()).promotions?.length ?? 0, 0);
  await assert.rejects(
    val(
      "select tt_order((select id from packages where code='PACK10'),'BRINGFRIEND')",
    ),
    /BAD_PROMO/,
  );
  await setPromoExpiry(db, 365);
  await db.exec("set role anon");
  await assert.rejects(state, /permission denied/);
  await db.exec("set role authenticated");
  await signIn(student);
  const start = await state(),
    token = start.currentUser.qr_token;
  assert.equal(start.members, null);
  assert.equal(start.packages.length, 7);
  const order = (code, promo = "") =>
    val("select tt_order((select id from packages where code=$1),$2)", [
      code,
      promo,
    ]);
  await assert.rejects(order("FIRST80", "BRINGFRIEND"), /BAD_PROMO/);
  const oid = await order("PACK10", "BRINGFRIEND");
  assert.equal(await order("PACK10", "BRINGFRIEND"), oid);
  const pending = (await state()).payments[0];
  assert.equal(pending.amount_vnd, 1000000);
  const review = (id, ref, accept = true) =>
    val("select tt_review($1,$2,$3)", [id, accept, ref]);
  const scan = (code = token, method = "qr") =>
    val("select tt_checkin($1,$2,$3)", [code, cls, method]);
  await assert.rejects(review(oid, "FAKE"), /FORBIDDEN/);
  await assert.rejects(scan(), /FORBIDDEN/);
  await assert.rejects(
    query("update payments set status='approved'"),
    /permission denied/,
  );
  const editPlan = (item) =>
    val("select tt_update('package',$1::jsonb)", [JSON.stringify(item)]);
  const item = {
    id: pending.package_id,
    nameVi: "Gói mới",
    category: "session_pack",
    credits: 12,
    durationDays: 120,
    priceVnd: 1500000,
    freezeDaysAllowed: 7,
  };
  await assert.rejects(editPlan(item), /FORBIDDEN/);
  await signIn(teacher);
  await assert.rejects(editPlan(item), /FORBIDDEN/);
  await signIn(admin);
  await assert.rejects(editPlan({ ...item, priceVnd: -1 }), /INVALID_PACKAGE/);
  await editPlan(item);
  await editPlan({
    ...item,
    id: null,
    category: "unlimited",
    nameVi: "Tập tự do",
  });
  const catalog = (await state()).packages;
  assert.equal(catalog.length, 8);
  assert.equal(catalog.find((p) => p.id === item.id).credits, 12);
  assert.equal(catalog.find((p) => p.name_vi === "Tập tự do").credits, null);
  await signIn(student);
  assert.equal(
    (await state()).payments[0].package_name_vi,
    pending.package_name_vi,
  );
  const raw = JSON.stringify({
    id: 123,
    content: "ACB " + pending.transfer_code,
    accountNumber: pending.account_no,
    transferType: "in",
    gateway: "ACB",
    transferAmount: 1000000,
    referenceCode: "ABC123",
  });
  const signed = (text, ts = Math.floor(Date.now() / 1000)) =>
    new Headers({
      "X-SePay-Timestamp": String(ts),
      "X-SePay-Signature":
        "sha256=" +
        createHmac("sha256", "test")
          .update(ts + "." + text)
          .digest("hex"),
    });
  assert.equal(bankEvent(raw + " ", signed(raw), "test"), null);
  assert.equal(bankEvent(raw, signed(raw, 1700000000), "test"), null);
  const out = raw.replace('"in"', '"out"');
  assert.equal(bankEvent(out, signed(out), "test"), null);
  const event = bankEvent(raw, signed(raw), "test");
  const bank = (overrides = {}) =>
    val(
      "select tt_bank($1,$2,$3,$4,$5,$6)",
      Object.values({ ...event, ...overrides }),
    );
  await assert.rejects(bank(), /permission denied/);
  await db.exec("set role service_role");
  for (const changed of [
    { amount: 1 },
    { account: "bad" },
    { bank: "bad" },
    { code_in: "bad" },
  ])
    await assert.rejects(bank(changed));
  await bank();
  await bank();
  await db.exec("set role authenticated");
  assert.equal((await state()).passes.length, 1);
  await assert.rejects(order("FIRST80"), /FIRST_ONLY/);
  await signIn(other);
  assert.equal((await state()).payments, null);
  const second = await order("FIRST80");
  await signIn(teacher);
  await assert.rejects(scan("UNKNOWN"), /UNKNOWN_STUDENT/);
  await assert.rejects(review(second, "FAKE"), /FORBIDDEN/);
  await scan();
  await assert.rejects(scan(), /DUPLICATE_SCAN/);
  await signIn(admin);
  await assert.rejects(review(second, "abc123"), /duplicate key/);
  await review(second, "XYZ123");
  await review(second, "XYZ123");
  const report = await state();
  assert.equal(report.passes.length, 2);
  assert.equal(report.attendanceLogs.length, 1);
  assert.equal(report.passes[0].remaining_credits, 9);
  assert.equal(report.attendanceLogs[0].pass_id, report.passes[0].id);
  await signIn(student);
  assert.equal((await state()).currentUser.total_attended, 1);
  const reject = await order("WALKIN");
  await signIn(admin);
  await review(reject, "", false);
  await assert.rejects(review(reject, "REF"), /INVALID_PAYMENT/);

  await signIn(other);
  const otherCode = (await state()).currentUser.student_code;
  await signIn(teacher);
  await scan(otherCode, "manual");
  await signIn(other);
  assert.equal((await state()).passes[0].status, "exhausted");
  await assert.rejects(order("FIRST80"), /FIRST_ONLY/);
  await db.exec("reset role");
  await query(
    "update profiles set birth_md=to_char(now() at time zone 'Asia/Ho_Chi_Minh','MM-DD') where id=$1",
    [student],
  );
  await query(
    "update user_passes set expires_at=(now() at time zone 'Asia/Ho_Chi_Minh')::date-1 where user_id=$1",
    [student],
  );
  await db.exec("set role authenticated");
  await signIn(student);
  assert.equal((await state()).passes[0].status, "expired");
  await assert.rejects(order("UNL3M", "TANGOBDAY"), /BAD_PROMO/);
  const gift = await order("PACK15", "TANGOBDAY");
  await signIn(admin);
  await review(gift, "BDAY123");
  await signIn(student);
  assert.equal(
    (await state()).passes.find((p) => p.payment_id === gift).remaining_credits,
    16,
  );
  await assert.rejects(order("PACK15", "TANGOBDAY"), /BAD_PROMO/);
  await assert.rejects(val("select tt_update('toggle','{}')"), /FORBIDDEN/);
  await assert.rejects(val("select tt_update('settings','{}')"), /FORBIDDEN/);
  await assert.rejects(val("select tt_class_code($1)", [cls]), /QR_WINDOW/);
  const assign = (id, from, to) =>
    val("select tt_staff($1,$2,$3)", [id, from, to]);
  await assert.rejects(assign(other, "student", "reception"), /FORBIDDEN/);
  await signIn(admin);
  await assert.rejects(assign(admin, "admin", "teacher"), /FORBIDDEN/);
  await assert.rejects(assign(other, "student", "admin"), /FORBIDDEN/);
  await assign(other, "student", "reception");
  await assert.rejects(assign(other, "student", "teacher"), /STALE_ROLE/);
  assert.equal((await state()).staff.length, 2);
  await signIn(other);
  assert.equal((await state()).members, null);
  await assert.rejects(review(oid, "INVALID"), /FORBIDDEN/);
  await assert.rejects(val("select tt_update('book','{}')"), /FORBIDDEN/);
  await assert.rejects(scan(), /DUPLICATE_SCAN/);
  await db.exec("reset role");
  const extra = await val(
    "insert into classes(title_vi,title_en,level,teacher_name,start_time,end_time,location) values('Test2','Test2','beginner','Teacher',now(),now()+interval '1 hour','Studio') returning id",
  );
  await db.exec("set role authenticated");
  const codeFor = () => val("select tt_class_code($1)", [extra]);
  const self = (code) => val("select tt_checkin($1,$2,'self')", [code, extra]);
  const stale = await codeFor();
  await signIn(admin);
  await assign(other, "reception", "student");
  await signIn(other);
  await assert.rejects(codeFor(), /QR_WINDOW/);
  await assert.rejects(scan(), /FORBIDDEN/);
  await signIn(student);
  await assert.rejects(self(stale), /EXPIRED_QR/);
  await signIn(teacher);
  const valid = await codeFor();
  await signIn(student);
  await assert.rejects(self(token), /EXPIRED_QR/);
  await self(valid);
  await assert.rejects(self(valid), /DUPLICATE_SCAN/);
  const latest = (await state()).attendanceLogs.find(
    (a) => a.class_id === extra,
  );
  assert.equal(latest.method, "self");
  assert.equal(latest.credits_before, 16);
  assert.equal(latest.credits_after, 15);
  await signIn(admin);
  await assign(other, "student", "reception");
  await signIn(other);
  assert.equal((await state()).attendanceLogs.length, 3);
  await assert.rejects(
    val("select tt_checkin($1,$2,'qr')", [token, extra]),
    /DUPLICATE_SCAN/,
  );
  await db.exec("reset role");
  assert.equal(await val("select count(*)::int from tt_role_history"), 3);
  await signIn(student);
  await assert.rejects(val("select tt_sheet_connect(true)"), /FORBIDDEN/);
  await signIn(admin);
  const access = await val("select tt_sheet_connect(true)");
  await db.exec("set role anon");
  const reportRows = async (key) => val("select tt_sheet_data($1)", [key]);
  await assert.rejects(reportRows("bad"), /FORBIDDEN/);
  const sheets = await reportRows(access);
  assert.deepEqual(
    sheets.map((rows) => rows[0]?.length ?? 0),
    [6, 8, 0, 9, 8, 5, 6],
  );
  assert.equal(sheets[3].length, 3);
  assert.equal(sheets[6].length, 3);
  assert.ok(!JSON.stringify(sheets).includes(token));
  await db.exec("set role authenticated");
  await val("select tt_sheet_connect(false)");
  await assert.rejects(reportRows(access), /FORBIDDEN/);
  await db.exec("reset role");
  await db.exec(file("practilonga"));
  await db.exec(file("guest_tickets"));
  const evening = await val(
    "insert into classes(title_vi,title_en,level,teacher_name,start_time,end_time,location,class_type) values('Dance','Dance','beginner','Host',now(),now()+interval '1 hour','Studio','practilonga') returning id",
  );
  await db.exec("set role authenticated");
  await signIn(admin);
  await assign(other, "reception", "student");
  const ad = (await state()).banners.find((b) => b.slot === "partner");
  const saveAd = (b) => val("select tt_save_ad($1)", [JSON.stringify(b)]);
  await val("select tt_click($1)", [ad.id]);
  assert.equal((await state()).banners.find((b) => b.id === ad.id).clicks, 1);
  await saveAd({ ...ad, active: false });
  const adjust = (action, target, qty, expected = "") =>
    val("select tt_adjust(gen_random_uuid(),$1,$2,$3,'TEST',$4)", [
      action,
      target,
      qty,
      expected,
    ]);
  await adjust("gift", student, 1);
  await signIn(student);
  const beforePair = await state();
  assert.equal(beforePair.banners.length, 1);
  assert.equal(beforePair.promotions, null);
  await assert.rejects(saveAd(ad), /FORBIDDEN/);
  await assert.rejects(adjust("gift", student, 1), /FORBIDDEN/);
  await assert.rejects(order("PACK10", "BRINGFRIEND"), /BAD_PROMO/);
  await assert.rejects(order("COUPLE"), /BAD_PARTNER/);
  const pair = (code) =>
    val("select tt_pair_order($1,$2,'leader')", [code, evening]);
  await assert.rejects(
    pair(beforePair.currentUser.student_code),
    /BAD_PARTNER/,
  );
  const pairId = await pair(otherCode);
  assert.equal(await pair(otherCode), pairId);
  await signIn(admin);
  await adjust("discount", pairId, 20000, "220000");
  await assert.rejects(
    adjust("discount", pairId, 5000, "220000"),
    /INVALID_CHANGE/,
  );
  assert.equal(
    (await state()).payments.find((p) => p.id === pairId).amount_vnd,
    200000,
  );
  const reviewPair = (amount) =>
    val("select tt_review_amount($1,true,'PAIR01',$2)", [pairId, amount]);
  await assert.rejects(reviewPair(220000), /STALE_TOTAL/);
  await assert.rejects(review(pairId, "PAIR01"), /STALE_TOTAL/);
  await reviewPair(200000);
  await reviewPair(200000);
  const paidPair = (await state()).passes.filter(
    (p) => p.pair_class === evening,
  );
  assert.equal(paidPair.length, 2);
  await assert.rejects(
    adjust("bonus", paidPair[0].id, 1, "1"),
    /INVALID_CHANGE/,
  );
  const together = (code) =>
    val("select tt_checkin($1,$2,'manual')", [code, evening]);
  await together(otherCode);
  await together(beforePair.currentUser.student_code);
  await assert.rejects(together(otherCode), /DUPLICATE_SCAN/);
  const afterPair = await state();
  assert.equal(
    afterPair.passes.filter(
      (p) => p.pair_class === evening && p.remaining_credits === 0,
    ).length,
    2,
  );
  for (const p of beforePair.passes)
    assert.equal(
      afterPair.passes.find((a) => a.id === p.id).remaining_credits,
      p.remaining_credits,
    );
  const freePass = beforePair.passes.find((p) => p.payment_id === null);
  await adjust("bonus", freePass.id, 2, "1");
  await adjust("extend", freePass.id, 3, String(freePass.duration_days));
  const res = await state();
  assert.equal(res.adjustments.length, 4);
  assert.equal(
    res.passes.find((p) => p.id === freePass.id).remaining_credits,
    3,
  );
  {
    await db.exec("reset role");
    const dance = () =>
      val(
        "insert into classes(title_vi,title_en,level,teacher_name,start_time,end_time,location,class_type) values('Guest Test','Guest Test','beginner','Host',now(),now()+interval '1 hour','Studio','practilonga') returning id",
      );
    const night = await dance(),
      second = await dance(),
      third = await dance();
    await val(
      "update profiles set phone='0900000009' where id=$1 returning id",
      [other],
    );
    await db.exec("set role authenticated");
    await signIn(student);
    const guestOrder = (name = "Lan", sid = night) =>
      val("select tt_guest_order($1,'',$2,'follower')", [name, sid]);
    await assert.rejects(guestOrder(" "), /BAD_GUEST/);
    await assert.rejects(
      val("select * from tt_pair_guests"),
      /permission denied/,
    );
    const ticket = await guestOrder();
    assert.equal(await guestOrder(), ticket);
    await assert.rejects(pair(otherCode), /PAIR_CONFLICT/);
    const arrive = (a, b, id = ticket, sid = night) =>
      val("select tt_pair_checkin($1,$2,$3,$4)", [id, sid, a, b]);
    const request = () => val("select tt_guest_request($1)", [ticket]);
    await assert.rejects(arrive(true, true), /FORBIDDEN/);
    await signIn(other);
    assert.ok(!(await state()).pairs?.length);
    await signIn(admin);
    await assert.rejects(arrive(true, true), /INVALID_PAYMENT/);
    const approveGuest = (id, ref) =>
      val("select tt_review_amount($1,true,$2,220000)", [id, ref]);
    await approveGuest(ticket, "GUEST001");
    const key2 = await val("select tt_sheet_connect(true)");
    const before = await reportRows(key2);
    const classToken = await val("select tt_class_code($1)", [night]);
    await signIn(student);
    await assert.rejects(request(), /WRONG_SESSION/);
    await val("select tt_checkin($1,$2,'self')", [classToken, night]);
    await request();
    const ticketState = async () =>
      (await state()).pairs.find((p) => p.id === ticket);
    assert.ok((await ticketState()).requestedAt);
    assert.ok(!(await ticketState()).partnerAt);
    await signIn(teacher);
    await assert.rejects(arrive(true, true, ticket, second), /INVALID_PAYMENT/);
    assert.equal(await arrive(true, true), 1);
    await assert.rejects(arrive(false, true), /DUPLICATE_SCAN/);
    assert.ok(!(await ticketState()).claimCode);
    await signIn(student);
    const claim = (await ticketState()).claimCode;
    await signIn(other);
    await val("select tt_claim_guest($1)", [claim]);
    const link = () => val("select tt_link_guest($1,$2,true)", [ticket, other]);
    await assert.rejects(link(), /FORBIDDEN/);
    await signIn(admin);
    await link();
    await assert.rejects(link(), /BAD_CLAIM/);
    const after = await reportRows(key2);
    assert.equal(after[3].length, before[3].length + 2);
    assert.equal(
      after[3].filter((row) => row[3] === "Guest Test" && row.length === 9)
        .length,
      2,
    );
    assert.equal(after[5].length, before[5].length);
    assert.equal(after[5].filter((row) => row[3] === 220000).length, 1);
    assert.ok(!JSON.stringify(after).includes(claim));
    await signIn(other);
    assert.equal(
      (await state()).attendanceLogs.filter((a) => a.class_id === night).length,
      1,
    );
    await signIn(student);
    const next = await guestOrder("Chi", second);
    await signIn(admin);
    await approveGuest(next, "GUEST002");
    assert.equal(await arrive(false, true, next, second), 1);
    assert.equal(await arrive(true, true, next, second), 1);
    await signIn(student);
    const byPhone = await val(
      "select tt_pair_order('+84900000009',$1,'leader')",
      [third],
    );
    await signIn(admin);
    await approveGuest(byPhone, "MEMBER003");
    assert.equal(await arrive(true, true, byPhone, third), 2);
    const finalState = await state();
    for (const p of res.passes)
      assert.equal(
        finalState.passes.find((x) => x.id === p.id).remaining_credits,
        p.remaining_credits,
      );
    console.log(
      "PASS: guest and member tickets, delayed arrivals, QR, verification, linking and reporting",
    );
  }
  const reordered = {
    id: res.packages.find((p) => p.code === "PACK20").id,
    category: "session_pack",
    credits: 20,
    durationDays: 240,
    nameVi: "20 buổi",
    priceVnd: 1800000,
    badgeVi: "Test",
    sortOrder: 1,
  };
  await val("select tt_update('package',$1)", [JSON.stringify(reordered)]);
  assert.equal((await state()).packages[0].badge_vi, "Test");
  console.log(
    "PASS: Couple, check-in priority, admin adjustments, ordering, badges and campaign visibility",
  );
  console.log(
    "PASS: sheets, staff, self check-in, migrations, role isolation, checkout, promos, HMAC, bank matching, retries, manual review, QR, attendance and reporting",
  );
} catch (e) {
  console.error(e.message, e.where, e.stack?.split("\n").slice(-3));
  process.exitCode = 1;
} finally {
  await db.close();
}
