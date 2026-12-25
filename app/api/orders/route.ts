import { z } from "zod";
import { ApiError, authed, limit } from "@/lib/api";
import { one, q, tx } from "@/lib/db";
import { tashkent } from "@/lib/format";
import { PRODUCTS } from "@/lib/menu";
import { openButton, orderText, tellAdmins } from "@/lib/orders";
import { cleanPhone } from "@/lib/phone";
import { quote, salePrice } from "@/lib/pricing";
import { getSettings } from "@/lib/settings";
import { translator } from "@/lib/i18n";
import type { Order, Product, Req } from "@/lib/types";

export const GET = authed(async ({ user }) => ({
  orders: await q<Order>("select * from orders where user_id=$1 order by created_at desc limit 50", [user.id]),
  requests: await q<Req>("select * from requests where user_id=$1 order by created_at desc limit 50", [user.id]),
}));

const body = z.object({
  key: z.uuid(),
  items: z.array(z.object({ id: z.number().int(), variant: z.number().int().min(0), qty: z.number().int().min(1).max(50) })).min(1).max(60),
  kind: z.enum(["delivery", "pickup"]),
  name: z.string().trim().max(60), phone: z.string().max(30),
  address: z.string().trim().max(300).default(""),
  lat: z.number().min(-90).max(90).nullable().default(null), lng: z.number().min(-180).max(180).nullable().default(null),
  at: z.string().regex(/^(\d{4}-\d\d-\d\d \d\d:\d\d)?$/).default(""),
  comment: z.string().trim().max(500).default(""),
  pay: z.enum(["cash", "card"]), usePoints: z.boolean().default(false),
  total: z.number().int(), // mijoz ko‘rgan summa
});
export const POST = authed(async ({ req, user }) => {
  const b = body.parse(await req.json());
  const dup = await one<Order>("select * from orders where client_key=$1 and user_id=$2", [b.key, user.id]);
  if (dup) return dup;
  await limit(`order:${user.id}`, 10, 60);
  const s = await getSettings();
  if (!s.open) throw new ApiError(400, "error.closed");
  if (!b.name) throw new ApiError(400, "error.name");
  const phone = cleanPhone(b.phone);
  if (!phone) throw new ApiError(400, "error.phone");
  if (b.kind === "delivery" && !b.address) throw new ApiError(400, "error.address");
  if (b.at && (b.at <= tashkent() || b.at > tashkent(Date.now() + 15 * 864e5))) throw new ApiError(400, "error.time");
  if (b.pay === "card" && !s.cardNumber) throw new ApiError(409, "error.changed");

  const products = new Map((await q<Product>(`${PRODUCTS} and c.active and p.available and p.id=any($1)`, [b.items.map((i) => i.id)])).map((p) => [p.id, p]));
  const lines = b.items.map((i) => {
    const p = products.get(i.id), v = p?.variants[i.variant];
    if (!p || !v) throw new ApiError(409, "error.changed");
    return { cat: p.cat, id: p.id, variant: i.variant, name_uz: p.name_uz, name_ru: p.name_ru, v_uz: v.uz, v_ru: v.ru, price: salePrice(v.price, p.sale), qty: i.qty };
  });
  const c = quote(lines, s, { kind: b.kind, points: b.usePoints ? user.points : 0 });
  if (c.belowMin) throw new ApiError(400, "error.min");
  if (c.total !== b.total) throw new ApiError(409, "error.changed");

  const order = await tx(async (q) => {
    if (c.points && !(await q("update users set points=points-$2 where id=$1 and points>=$2 returning 1", [user.id, c.points])).length) throw new ApiError(409, "error.points");
    await q("update users set phone=$2, address=case when $3='' then address else $3 end where id=$1", [user.id, phone, b.address]);
    const r = await q<Order>(
      `insert into orders(client_key,user_id,kind,items,subtotal,discount,delivery_fee,points_used,points_earned,total,name,phone,address,lat,lng,wanted_at,comment,pay)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) returning *`,
      [b.key, user.id, b.kind, JSON.stringify(lines.map(({ cat: _, ...l }) => l)), c.subtotal, c.discount, c.fee, c.points, c.earned, c.total, b.name, phone,
        b.kind === "delivery" ? b.address : "", b.kind === "delivery" ? b.lat : null, b.kind === "delivery" ? b.lng : null, b.at, b.comment, b.pay]);
    return r[0];
  }).catch(async (e) => {
    // Bir vaqtda kelgan ikkinchi so‘rov: birinchisini qaytaramiz.
    if (e.code !== "23505") throw e;
    const first = await one<Order>("select * from orders where client_key=$1 and user_id=$2", [b.key, user.id]);
    if (!first) throw new ApiError(400, "error.invalid");
    return { ...first, repeated: true };
  });
  if (!("repeated" in order)) {
    const t = translator("uz");
    // Yetkazish narxi noma’lum bo‘lsa, admin uni panelda kiritib qabul qiladi.
    const quick = order.kind === "delivery" && order.delivery_fee === null ? [] : [[{ text: t("adm.accept"), callback_data: `o:accepted:${order.id}` }, { text: t("adm.reject"), callback_data: `o:cancelled:${order.id}` }]];
    await tellAdmins(orderText(order), [...quick, openButton(t("adm.title"), "/admin")]);
  }
  return order;
});
