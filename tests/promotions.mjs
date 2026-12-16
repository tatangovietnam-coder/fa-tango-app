// Only used with the disposable PGlite databases created by the test suites.
export async function setPromoExpiry(db, days) {
  await db.query(
    `update public.promotions
        set valid_until = (now() at time zone 'Asia/Ho_Chi_Minh')::date + $1::int
      where code in ('TANGOBDAY', 'BRINGFRIEND')`,
    [days],
  );
}
