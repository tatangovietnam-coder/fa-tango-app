import { createHmac, timingSafeEqual } from "node:crypto";
export function bankEvent(raw: string, headers: Headers, secret: string) {
  const ts = headers.get("x-sepay-timestamp") || "";
  const sig = headers.get("x-sepay-signature") || "";
  if (
    !secret ||
    !/^\d{10}$/.test(ts) ||
    Math.abs(Date.now() / 1000 - Number(ts)) > 300 ||
    !/^sha256=[0-9a-f]{64}$/i.test(sig)
  )
    return null;
  const expected = createHmac("sha256", secret)
    .update(ts + "." + raw)
    .digest();
  if (!timingSafeEqual(expected, Buffer.from(sig.slice(7), "hex"))) return null;
  const data = JSON.parse(raw);
  const codes = String(data.content)
    .toUpperCase()
    .match(/TT[A-F0-9]{14}(?![A-Z0-9])/g);
  if (
    data.transferType !== "in" ||
    !Number.isSafeInteger(data.id) ||
    data.id <= 0 ||
    !Number.isSafeInteger(data.transferAmount) ||
    data.transferAmount <= 0 ||
    codes?.length !== 1 ||
    !data.accountNumber ||
    !data.gateway ||
    !String(data.referenceCode ?? "").trim()
  )
    return null;
  return {
    code_in: codes[0],
    amount: data.transferAmount,
    account: String(data.accountNumber),
    bank: data.gateway,
    event_id: String(data.id),
    reference: String(data.referenceCode),
  };
}
