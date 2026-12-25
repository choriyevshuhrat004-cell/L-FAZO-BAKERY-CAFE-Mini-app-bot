import { z } from "zod";
import { ApiError, authed, notFound } from "@/lib/api";
import { one, q } from "@/lib/db";
import { PRODUCTS } from "@/lib/menu";
import { moveOrder, moveReq, openButton } from "@/lib/orders";
import { reviewReceipt } from "@/lib/payments";
import { getSettings, settingsSchema } from "@/lib/settings";
import { translator } from "@/lib/i18n";
import { tg } from "@/lib/telegram";
type P = { section: string };

export const GET = authed<P>(async ({ req, params }) => {
  const old = new URL(req.url).searchParams.get("old") === "1";
  switch (params.section) {
    case "orders": return {
      orders: await q(`select * from orders where (status in ('done','cancelled') and paid<>'review') = $1 order by created_at ${old ? "desc" : "asc"} limit 100`, [old]),
      today: await one(`select count(*)::int orders, coalesce(sum(total) filter (where status='done'),0)::int revenue, (select count(*)::int from orders where status='new') waiting
        from orders where (created_at at time zone 'Asia/Tashkent')::date = (now() at time zone 'Asia/Tashkent')::date`),
    };
    case "requests": return q(`select * from requests where (status in ('done','cancelled')) = $1 order by case when $1 then null else data->>'at' end, created_at desc limit 100`, [old]);
    case "menu": return {
      categories: await q("select * from categories order by sort, id"),
      products: await q(`${PRODUCTS} order by p.sort, p.id`),
    };
    case "promos": return q("select * from promos order by id desc");
    case "clients": return q(`select u.id, u.first_name, u.last_name, u.username, u.phone, u.points, u.is_admin, count(o.id) filter (where o.status='done')::int orders, coalesce(sum(o.total) filter (where o.status='done'),0)::int spent
      from users u left join orders o on o.user_id=u.id group by u.id order by u.is_admin desc, spent desc, u.created_at desc limit 200`);
    case "settings": return getSettings();
  }
  throw notFound();
}, { admin: true });

const name = z.string().trim().min(1).max(120), text = z.string().trim().max(400), id = z.number().int().nullable();
const img = z.string().max(500).refine((s) => !s || s.startsWith("/") || s.startsWith("https://"));
const uuid = z.uuid(), money = z.number().int().min(0).max(100_000_000);
export const POST = authed<P>(async ({ req, params, user }) => {
  const body = await req.json();
  switch (params.section) {
    case "orders": {
      const b = z.object({ id: uuid, to: z.enum(["accepted", "ready", "done", "cancelled"]), fee: money.optional() }).parse(body);
      return moveOrder(b.id, b.to, { fee: b.fee });
    }
    case "receipt": {
      const b = z.object({ id: uuid, to: z.enum(["yes", "rejected"]) }).parse(body);
      return reviewReceipt(b.id, b.to);
    }
    case "requests": {
      const b = z.object({ id: uuid, to: z.enum(["accepted", "done", "cancelled"]), price: money.nullable().default(null), reply: text.default("") }).parse(body);
      return moveReq(b.id, b.to, b.price, b.reply);
    }
    case "admins": {
      const b = z.object({ id: z.coerce.number().int(), admin: z.boolean() }).parse(body);
      if (b.id === user.id) throw new ApiError(400, "error.self"); // kamida bitta admin doim qoladi
      const r = await one("update users set is_admin=$2 where id=$1 and is_admin<>$2 returning id", [b.id, b.admin]);
      const t = translator("uz");
      if (r && b.admin) await tg("sendMessage", { chat_id: b.id, text: t("bot.adminYes"), reply_markup: { inline_keyboard: [openButton(t("adm.title"), "/admin")] } });
      return;
    }
    case "available": {
      const b = z.object({ id: z.number().int(), available: z.boolean() }).parse(body);
      await q("update products set available=$2 where id=$1", [b.id, b.available]);
      return;
    }
    case "products": {
      const b = z.object({
        id, category_id: z.number().int(), name_uz: name, name_ru: name, desc_uz: text, desc_ru: text, image: img, sale: z.number().int().min(0).max(90), hit: z.boolean(), available: z.boolean(),
        variants: z.array(z.object({ uz: z.string().trim().max(60), ru: z.string().trim().max(60), price: money.min(1) })).min(1).max(12).refine((v) => v.length === 1 || v.every((x) => x.uz && x.ru)),
        deleted: z.boolean().default(false),
      }).parse(body);
      const v = [b.category_id, b.name_uz, b.name_ru, b.desc_uz, b.desc_ru, b.image, JSON.stringify(b.variants), b.sale, b.hit, b.available, b.deleted];
      if (b.id) await q("update products set category_id=$1,name_uz=$2,name_ru=$3,desc_uz=$4,desc_ru=$5,image=$6,variants=$7,sale=$8,hit=$9,available=$10,deleted=$11 where id=$12", [...v, b.id]);
      else await q("insert into products(category_id,name_uz,name_ru,desc_uz,desc_ru,image,variants,sale,hit,available,deleted,sort) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,(select coalesce(max(sort),0)+1 from products))", v);
      return;
    }
    case "categories": {
      const b = z.object({ id, name_uz: name, name_ru: name, active: z.boolean() }).parse(body);
      if (b.id) await q("update categories set name_uz=$2,name_ru=$3,active=$4 where id=$1", [b.id, b.name_uz, b.name_ru, b.active]);
      else await q("insert into categories(slug,name_uz,name_ru,active,sort) values ($1,$2,$3,$4,(select coalesce(max(sort),0)+1 from categories))", [`c${Date.now().toString(36)}`, b.name_uz, b.name_ru, b.active]);
      return;
    }
    case "promos": {
      const b = z.object({ id, title_uz: name, title_ru: name, text_uz: text, text_ru: text, image: img, cat: z.string().max(40), active: z.boolean(), deleted: z.boolean().default(false) }).parse(body);
      if (b.id && b.deleted) await q("delete from promos where id=$1", [b.id]);
      else if (b.id) await q("update promos set title_uz=$2,title_ru=$3,text_uz=$4,text_ru=$5,image=$6,cat=$7,active=$8 where id=$1", [b.id, b.title_uz, b.title_ru, b.text_uz, b.text_ru, b.image, b.cat, b.active]);
      else await q("insert into promos(title_uz,title_ru,text_uz,text_ru,image,cat,active) values ($1,$2,$3,$4,$5,$6,$7)", [b.title_uz, b.title_ru, b.text_uz, b.text_ru, b.image, b.cat, b.active]);
      return;
    }
    case "settings":
      await q("insert into settings(key,value) values ('main',$1) on conflict (key) do update set value=$1", [JSON.stringify(settingsSchema.parse(body))]);
      return;
  }
  throw notFound();
}, { admin: true });
