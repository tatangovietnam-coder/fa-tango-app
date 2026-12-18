import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useApp } from "@/context/AppContext";
import { day, stamp } from "@/lib/display";
import type { PairTicket } from "@/lib/types";
import Dialog from "./Dialog";
import StudioLogo from "./StudioLogo";

export const pairPrefix = "TTPAIR/";
function Seats({
  p,
  select,
  checked,
}: {
  p: PairTicket;
  select?: (index: number) => void;
  checked?: boolean[];
}) {
  const { vi } = useApp();
  return (
    <div className="pairSeats">
      {[p.buyer, p.partner].map((name, i) => {
        const at = i ? p.partnerAt : p.buyerAt;
        const leader = i ? p.side === "follower" : p.side === "leader";
        const pending = i === 1 && !!p.requestedAt;
        const info = (
          <div className="min-w-0">
            <p className="font-bold">
              {name} · {leader ? "Leader" : "Follower"}
            </p>
            <p className="text-sm">
              {i === 0
                ? p.buyerCode
                : p.guest
                  ? vi
                    ? "Khách mời"
                    : "Guest"
                  : vi
                    ? "Thành viên"
                    : "Member"}{" "}
              ·{" "}
              {at
                ? "✓ " + stamp(at)
                : pending
                  ? vi
                    ? "Chờ nhân viên xác nhận"
                    : "Awaiting staff"
                  : vi
                    ? "Chưa điểm danh"
                    : "Not checked in"}
            </p>
          </div>
        );
        return select ? (
          <label key={i}>
            <input
              type="checkbox"
              checked={!!at || !!checked?.[i]}
              disabled={!!at}
              onChange={() => select(i)}
            />
            {info}
          </label>
        ) : (
          <div className="break-words" key={i}>
            {info}
          </div>
        );
      })}
    </div>
  );
}

function Ticket({ p }: { p: PairTicket }) {
  const { vi, reportGuest, refresh } = useApp();
  const [busy, wait] = useState(false),
    [error, tell] = useState("");
  const current = day(new Date(p.startsAt)) >= day();
  return (
    <article className="panel space-y-3" data-pair-ticket>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <StudioLogo />
        <button className="underline text-sm" onClick={refresh}>
          {vi ? "Cập nhật" : "Refresh"}
        </button>
      </div>
      <h3>
        {vi ? "Vé đôi" : "2 to Tango"} · {stamp(p.startsAt)}
      </h3>
      <Seats p={p} />
      {current && !(p.buyerAt && p.partnerAt) && (
        <>
          <QRCodeSVG
            title={vi ? "Mã điểm danh Vé đôi" : "Pair check-in code"}
            className="mx-auto"
            marginSize={4}
            value={pairPrefix + p.id}
            size={184}
          />
          <p className="muted text-center">
            {vi
              ? "Đưa mã này cho tiếp tân. Nếu đến khác giờ, người đến sau chỉ cần báo tên và mã TT của người đặt vé."
              : "Show this code at reception. If arriving separately, give the buyer’s name and TT code."}
          </p>
          {p.guest && p.buyerAt && !p.partnerAt && !p.requestedAt && (
            <button
              className="outlineBtn w-full"
              disabled={busy}
              onClick={async () => {
                wait(true);
                tell("");
                try {
                  await reportGuest(p.id);
                } catch (e) {
                  tell((e as Error).message);
                } finally {
                  wait(false);
                }
              }}
            >
              {vi
                ? "Báo khách đã đến để tiếp tân xác nhận"
                : "Notify reception that my guest is here"}
            </button>
          )}
        </>
      )}
      {p.claimCode && (
        <details>
          <summary className="cursor-pointer font-bold">
            {vi ? "Mã nhận lịch sử cho khách" : "Guest history code"}
          </summary>
          <p className="muted my-2">
            {vi
              ? "Chỉ gửi mã này cho khách đi cùng. Sau khi đăng ký, khách nhập mã ở mục Điểm danh để quản trị viên xác minh."
              : "Share only with your guest. After registering, they can enter this code under Check in for admin verification."}
          </p>
          <code className="select-all">{p.claimCode}</code>
        </details>
      )}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}

export function MyTickets() {
  const { pairs, vi } = useApp();
  const paid = pairs.filter((p) => p.status === "approved");
  const past = paid.filter(
    (p) => day(new Date(p.startsAt)) < day() && p.claimCode,
  );
  return (
    <>
      {paid
        .filter((p) => day(new Date(p.startsAt)) >= day())
        .reverse()
        .map((p) => (
          <Ticket key={p.id} p={p} />
        ))}
      {past.length > 0 && (
        <details>
          <summary className="cursor-pointer">
            {vi ? "Mã nhận lịch sử các vé trước" : "Past guest codes"}
          </summary>
          {past.map((p) => (
            <Ticket key={p.id} p={p} />
          ))}
        </details>
      )}
    </>
  );
}

export function ClaimVisit() {
  const { vi, claimGuest } = useApp();
  const [code, enter] = useState(""),
    [note, tell] = useState(""),
    [busy, wait] = useState(false);
  return (
    <details className="panel">
      <summary className="cursor-pointer font-bold">
        {vi
          ? "Đã từng đi Vé đôi với tư cách khách mời?"
          : "Previously attended as a guest?"}
      </summary>
      <p className="my-3 muted">
        {vi
          ? "Xin mã nhận lịch sử từ người đặt vé. Quản trị viên sẽ xác minh trước khi thêm buổi này vào tài khoản của bạn."
          : "Ask the buyer for your history code. An admin will verify your identity before adding this visit."}
      </p>
      <label>
        {vi ? "Mã nhận lịch sử" : "Guest history code"}
        <input
          value={code}
          onChange={(e) => enter(e.target.value)}
          maxLength={20}
        />
      </label>
      <button
        className="outlineBtn mt-3"
        disabled={busy || !code.trim()}
        onClick={async () => {
          wait(true);
          try {
            await claimGuest(code);
            enter("");
            tell(vi ? "Đã gửi yêu cầu xác minh." : "Sent for verification.");
          } catch (e) {
            tell((e as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        {vi ? "Gửi yêu cầu" : "Request review"}
      </button>
      {note && <p role="status">{note}</p>}
    </details>
  );
}

export function StaffTickets({
  session,
  selected,
  open,
  done,
}: {
  session: string;
  selected: string;
  open: (id: string) => void;
  done: (message: string) => void;
}) {
  const { vi, pairs, refresh } = useApp();
  const [q, search] = useState("");
  const list = pairs
    .filter((p) => p.classId === session && p.status === "approved")
    .sort(
      (a, b) =>
        Number(!!b.requestedAt && !b.partnerAt) -
        Number(!!a.requestedAt && !a.partnerAt),
    );
  const ticket = list.find((p) => p.id === selected);
  return (
    <>
      <section className="panel space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3>
            {vi ? "Vé đôi" : "2 to Tango"} · {list.length}
          </h3>
          <button className="underline text-sm" onClick={refresh}>
            {vi ? "Tải lại" : "Refresh"}
          </button>
        </div>
        {list.length > 0 && (
          <>
            <input
              type="search"
              className="field"
              placeholder={
                vi ? "Tên hoặc mã TT người đặt vé" : "Name or buyer’s TT code"
              }
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            {list
              .filter((p) =>
                [p.buyer, p.buyerCode, p.partner]
                  .join(" ")
                  .toLowerCase()
                  .includes(q.trim().toLowerCase()),
              )
              .map((p) => (
                <button
                  key={p.id}
                  className="block w-full border-t py-3 text-left break-words"
                  onClick={() => open(p.id)}
                >
                  <b>
                    {p.buyer} &amp; {p.partner}
                  </b>
                  <p className="muted">
                    {p.buyerCode} ·{" "}
                    {Number(!!p.buyerAt) + Number(!!p.partnerAt)}/2
                  </p>
                  {p.requestedAt && !p.partnerAt && (
                    <strong className="accent">
                      {vi
                        ? "Khách chờ xác nhận"
                        : "Guest awaiting confirmation"}
                    </strong>
                  )}
                </button>
              ))}
          </>
        )}
      </section>
      {selected && (
        <Dialog
          title={vi ? "Điểm danh Vé đôi" : "Pair check-in"}
          close={() => open("")}
        >
          {ticket ? (
            <ConfirmTicket key={ticket.id} p={ticket} done={done} />
          ) : (
            <p role="alert">
              {vi
                ? "Không tìm thấy vé đã thanh toán cho buổi này. Kiểm tra lại lịch và mã QR."
                : "No paid ticket found for this session. Check the date and QR."}
            </p>
          )}
        </Dialog>
      )}
    </>
  );
}
function ConfirmTicket({
  p,
  done,
}: {
  p: PairTicket;
  done: (message: string) => void;
}) {
  const { vi, checkPair } = useApp();
  const [checked, set] = useState([false, false]),
    [busy, wait] = useState(false),
    [error, tell] = useState("");
  const buyer = checked[0] && !p.buyerAt,
    partner = checked[1] && !p.partnerAt;
  const n = Number(buyer) + Number(partner);
  return (
    <div className="space-y-4">
      <p className="offerline">
        {vi ? "✓ Đã thanh toán" : "✓ Paid"} · {stamp(p.startsAt)}
      </p>
      <p>
        {vi
          ? "Đối chiếu tên và chỉ chọn người đã có mặt."
          : "Check names and select only those present."}
      </p>
      <Seats
        p={p}
        checked={checked}
        select={(i) => set((old) => old.map((v, k) => (k === i ? !v : v)))}
      />
      {error && <p role="alert">{error}</p>}
      <button
        className="primary w-full"
        disabled={busy || !n}
        onClick={async () => {
          wait(true);
          tell("");
          try {
            const count = await checkPair(p.id, p.classId, buyer, partner);
            done(
              vi
                ? "✓ Đã điểm danh thêm " + count + " người"
                : "✓ Checked in " + count,
            );
          } catch (e) {
            tell((e as Error).message);
            wait(false);
          }
        }}
      >
        {p.buyerAt && p.partnerAt
          ? vi
            ? "Đã điểm danh đủ 2 người"
            : "Both checked in"
          : vi
            ? "Xác nhận điểm danh (" + n + ")"
            : "Confirm check-in (" + n + ")"}
      </button>
    </div>
  );
}
