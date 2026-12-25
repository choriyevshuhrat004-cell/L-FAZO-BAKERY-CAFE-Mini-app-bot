import { ApiError } from "./api";
import { one, q, tx } from "./db";
import { formatDay, formatSum } from "./format";
import { pick, translator, type Lang, type T, type TextKey } from "./i18n";
import { getSettings } from "./settings";
import { statusLabel as statusKey } from "./status";
export { statusKey };
import { adminIds, appUrl, tg } from "./telegram";
import type { Order, OrderStatus, Req, ReqStatus } from "./types";

export const openButton = (text: string, path: string) => [{ text, web_app: { url: appUrl() + path } }];
const uzT = translator("uz");

export async function tellAdmins(text: string, inline_keyboard: object[][]) {
  const ids = new Set([...adminIds(), ...(await q<{ id: string }>("select id from users where is_admin")).map((r) => String(r.id))]);
  await Promise.all([...ids].map((chat_id) => tg("sendMessage", { chat_id, text, reply_markup: { inline_keyboard } })));
}
/** Mijozga uning tilida xabar yuboradi. */
export async function tellUser(id: string | number, make: (t: T) => string, path: string) {
  const u = await one<{ lang: Lang }>("select lang from users where id=$1", [id]);
  const t = translator(u?.lang ?? "uz");
  await tg("sendMessage", { chat_id: id, text: make(t), reply_markup: { inline_keyboard: [openButton(t("bot.view"), path)] } });
}

export const itemLine = (i: Order["items"][number], lang: Lang) => `${pick(i, lang, "name")}${pick(i, lang, "v") ? ` (${pick(i, lang, "v")})` : ""}`;

/** Admin uchun matn doim o‘zbekcha. */
export function orderText(o: Order) {
  const t = uzT;
  return [
    t("adm.new", { n: o.number }),
    "",
    ...o.items.map((i) => `${i.qty} × ${itemLine(i, "uz")}: ${formatSum(i.price * i.qty)}`),
    "",
    o.discount ? `${t("order.discount")}: −${formatSum(o.discount)}` : "",
    o.points_used ? `${t("order.pointsUsed")}: −${formatSum(o.points_used)}` : "",
    o.kind === "delivery" ? `${t("order.fee")}: ${o.delivery_fee === null ? t("order.feeAsk") : formatSum(o.delivery_fee)}` : "",
    `${t("order.total")}: ${formatSum(o.total)}, ${t(`order.${o.pay}`).toLowerCase()}`,
    "",
    `${t(`order.${o.kind}`)}${o.address ? `: ${o.address}` : ""}`,
    o.lat !== null ? `https://maps.google.com/?q=${o.lat},${o.lng}` : "",
    `${t("order.when")} ${o.wanted_at ? formatDay(o.wanted_at) : t("order.asap")}`,
    `${o.name}, ${o.phone}`,
    o.comment ? `${t("order.comment")}: ${o.comment}` : "",
  ].filter((s, i, a) => s || (i > 0 && a[i - 1] && i < a.length - 1)).join("\n").replace(/\n{3,}/g, "\n\n");
}
export function reqText(r: Req) {
  const t = uzT;
  return [
    t(r.kind === "cake" ? "adm.newCake" : "adm.newTable", { n: r.number }), "",
    r.kind === "cake" ? `${t(`cake.${r.data.cake}`)}, ${t("cake.kg", { n: r.data.kg })}` : t("table.people", { n: r.data.guests }),
    formatDay(r.data.at),
    r.kind === "cake" && r.data.text ? `${t("cake.text")}: ${r.data.text}` : "",
    r.kind === "cake" && r.data.photo ? `${t("adm.photo")}: ${r.data.photo.startsWith("/") ? appUrl() : ""}${r.data.photo}` : "",
    r.data.comment ? `${t("order.comment")}: ${r.data.comment}` : "",
    `${r.name}, ${r.phone}`,
  ].filter((s, i) => s || i === 1).join("\n");
}

export const NEXT: Record<OrderStatus, OrderStatus[]> = { new: ["accepted", "cancelled"], accepted: ["ready", "cancelled"], ready: ["done", "cancelled"], done: [], cancelled: [] };

/** Holat faqat navbatdagi bosqichga o‘tadi. Ball bir marta yoziladi, chunki eski holat shartda turadi. */
export async function moveOrder(id: string, to: OrderStatus, o: { userId?: number; fee?: number } = {}): Promise<Order> {
  const order = await tx(async (q) => {
    const cur = (await q<Order>("select * from orders where id=$1 and ($2::bigint is null or user_id=$2) for update", [id, o.userId ?? null]))[0];
    if (!cur) throw new ApiError(404, "error.notFound");
    if (!NEXT[cur.status].includes(to) || (o.userId && cur.status !== "new")) throw new ApiError(409, "error.late");
    const fee = to === "accepted" && cur.kind === "delivery" && cur.delivery_fee === null && o.fee !== undefined ? o.fee : null;
    const r = (await q<Order>("update orders set status=$2, delivery_fee=coalesce($3,delivery_fee), total=total+coalesce($3,0) where id=$1 returning *", [id, to, fee]))[0];
    const back = to === "done" ? r.points_earned : to === "cancelled" ? r.points_used : 0;
    if (back) await q("update users set points=points+$2 where id=$1", [r.user_id, back]);
    return r;
  });
  if (o.userId) await tellAdmins(uzT("adm.userCancelled", { n: order.number }), []);
  else {
    const { phone } = await getSettings();
    await tellUser(order.user_id, (t) => {
      const key = (to === "ready" ? `bot.st.ready.${order.kind}` : `bot.st.${to}`) as TextKey;
      const text = t(key, { n: order.number, phone, sum: formatSum(order.total, t.lang) });
      return to === "done" && order.points_earned ? `${text}\n${t("bot.st.points", { n: order.points_earned })}` : text;
    }, `/orders/${order.id}`);
  }
  return order;
}
const REQ_NEXT: Record<ReqStatus, ReqStatus[]> = { new: ["accepted", "cancelled"], accepted: ["done", "cancelled"], done: [], cancelled: [] };
export async function moveReq(id: string, to: ReqStatus, price: number | null, reply: string) {
  const from = (Object.keys(REQ_NEXT) as ReqStatus[]).filter((s) => REQ_NEXT[s].includes(to));
  const r = await one<Req>("update requests set status=$2, price=coalesce($3,price), reply=case when $4='' then reply else $4 end where id=$1 and status=any($5) returning *", [id, to, price, reply, from]);
  if (!r) throw new ApiError(409, "error.late");
  if (to === "done") return r;
  const { phone } = await getSettings();
  await tellUser(r.user_id, (t) => [
    t(to === "accepted" ? "bot.req.accepted" : "bot.req.cancelled", { what: t(r.kind === "cake" ? "cake.title" : "table.title"), n: r.number, phone }),
    formatDay(r.data.at, t.lang), to === "accepted" && r.price ? t("req.price", { sum: formatSum(r.price, t.lang) }) : "", reply,
  ].filter(Boolean).join("\n"), "/profile");
  return r;
}
