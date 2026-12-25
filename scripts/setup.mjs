// `npm run build` boshida ishlaydi: jadvallarni yaratadi, birinchi marta menyuni to‘ldiradi va production’da botni ulaydi.
import crypto from "node:crypto";
import fs from "node:fs/promises";
import pg from "pg";

const read = (f) => fs.readFile(new URL(f, import.meta.url), "utf8");
const db = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (db) {
  const c = new pg.Client({ connectionString: db });
  await c.connect();
  await c.query("begin");
  await c.query("select pg_advisory_xact_lock(7225522)");
  await c.query(await read("../lib/schema.sql"));
  // Faqat bir marta: keyin menyuni admin boshqaradi va deploy uning o‘zgarishlariga tegmaydi.
  if (!(await c.query("select 1 from settings where key='seeded'")).rowCount) {
    const m = JSON.parse(await read("../lib/menu.json")), ids = {};
    for (const [i, x] of m.categories.entries()) ids[x.slug] = (await c.query("insert into categories(slug,name_uz,name_ru,sort) values ($1,$2,$3,$4) returning id", [x.slug, x.uz, x.ru, i])).rows[0].id;
    for (const [i, x] of m.products.entries()) await c.query("insert into products(category_id,name_uz,name_ru,desc_uz,desc_ru,image,variants,hit,sort) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)", [ids[x.cat], x.uz, x.ru, x.desc_uz, x.desc_ru, x.image, JSON.stringify(x.variants), x.hit, i]);
    for (const x of m.promos) await c.query("insert into promos(title_uz,title_ru,text_uz,text_ru,image,cat) values ($1,$2,$3,$4,$5,$6)", [x.title_uz, x.title_ru, x.text_uz, x.text_ru, x.image, x.cat]);
    await c.query("insert into settings(key,value) values ('seeded','true')");
    console.log("✓ Menyu to‘ldirildi");
  }
  await c.query("commit");
  await c.end();
  console.log("✓ Baza jadvallari tayyor");
} else console.warn("! DATABASE_URL yo‘q — baza hali ulanmagan");

const token = process.env.TELEGRAM_BOT_TOKEN;
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const url = (process.env.APP_URL || (host && `https://${host}`) || "").replace(/\/$/, "");
if (process.env.VERCEL_ENV !== "production") console.log("· Production emas — bot sozlamalari o‘zgartirilmadi");
else if (!token) console.warn("! TELEGRAM_BOT_TOKEN yo‘q — bot hali ulanmagan");
else {
  const call = async (method, body) => {
    const r = await (await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json();
    if (!r.ok) throw new Error(`Telegram ${method}: ${r.description}`);
  };
  await call("setWebhook", { url: `${url}/api/telegram`, secret_token: crypto.createHmac("sha256", token).update("lefazo-webhook").digest("hex"), allowed_updates: ["message", "callback_query"] });
  for (const lang of ["uz", "ru"]) {
    const src = await read(`../lib/i18n/${lang}.ts`);
    const text = (key) => JSON.parse(src.match(new RegExp(`"${key.replace(".", "\\.")}":\\s*("(?:[^"\\\\]|\\\\.)*")`))[1]);
    const l = lang === "uz" ? {} : { language_code: lang };
    if (lang === "uz") await call("setChatMenuButton", { menu_button: { type: "web_app", text: text("bot.open"), web_app: { url } } });
    await call("setMyCommands", { commands: [{ command: "start", description: text("bot.start") }], ...l });
    await call("setMyDescription", { description: text("bot.description"), ...l });
    await call("setMyShortDescription", { short_description: text("bot.short"), ...l });
  }
  console.log(`✓ Bot ulandi: ${url}`);
}
