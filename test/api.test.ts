/** Haqiqiy Postgres kerak: TEST_DATABASE_URL (alohida bo‘sh baza!). Telegram so‘rovlari soxta javob oladi. */
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { one, q } from "@/lib/db";
import { tashkent } from "@/lib/format";
import { DEFAULTS } from "@/lib/settings";
import { webhookSecret } from "@/lib/telegram";
import { sign } from "./sign";
const TOKEN = "123:test", DB = process.env.TEST_DATABASE_URL;
const ali = { id: 501, first_name: "Ali" }, ivan = { id: 502, first_name: "Ivan", language_code: "ru" }, boss = { id: 999, first_name: "Admin" };
vi.mock("next/server", async (load) => ({ ...(await load<object>()), after: (fn: () => Promise<void>) => { jobs.push(fn); } })); // orqa fon ishini test o‘zi yurgizadi
const jobs: (() => Promise<void>)[] = [], replies: Record<string, object[]> = {};
const sent: { method: string; body: any }[] = [];
const call = async (route: any, method: string, { user, body, params = {}, headers = {}, url = "http://x/api" }: any = {}) => {
  const r: Response = await route[method](new Request(url, { method, headers: { ...(user ? { authorization: `tma ${sign(user, TOKEN)}` } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined }), { params: Promise.resolve(params) });
  return { status: r.status, json: (await r.json().catch(() => null)) as any };
};
describe.skipIf(!DB)("API", async () => {
  const [menuR, me, orders, order, requests, admin, hook] = await Promise.all([import("@/app/api/menu/route"), import("@/app/api/me/route"), import("@/app/api/orders/route"), import("@/app/api/orders/[id]/route"), import("@/app/api/requests/route"), import("@/app/api/admin/[section]/route"), import("@/app/api/telegram/route")]);
  const admin_ = admin;
  let sirniki: any, latte: any;
  const set = (x: object) => call(admin, "POST", { user: boss, params: { section: "settings" }, body: { ...DEFAULTS, ...x } });
  const make = (user: object, x: object = {}) => call(orders, "POST", { user, body: { key: crypto.randomUUID(), items: [{ id: sirniki.id, variant: 0, qty: 2 }], kind: "pickup", name: "Ali", phone: "901234567", pay: "cash", total: 98000, ...x } });
  const move = (id: string, to: string, x = {}, user: object = boss) => call(admin, "POST", { user, params: { section: "orders" }, body: { id, to, ...x } });
  const points = async (id: number) => (await one<{ points: number }>("select points from users where id=$1", [id]))!.points;
  beforeAll(async () => {
    Object.assign(process.env, { DATABASE_URL: DB, TELEGRAM_BOT_TOKEN: TOKEN, ADMIN_TELEGRAM_IDS: "999", APP_URL: "https://test.uz" });
    execFileSync("node", ["scripts/setup.mjs"], { env: process.env });
    execFileSync("node", ["scripts/setup.mjs"], { env: process.env }); // ikkinchi marta menyu ikkilanmaydi
    vi.stubGlobal("fetch", vi.fn(async (u: string, o: any) => { const body = JSON.parse(o.body); sent.push({ method: u.split("/").pop()!, body }); const bad = replies[body.chat_id]?.shift(); if (bad) return Response.json({ ok: false, ...bad }); return Response.json({ ok: true, result: { username: "test_bot" } }); }));
    await q("truncate orders, requests, users, rate_hits, broadcasts cascade"); await q("delete from settings where key='main'");
    const m = (await call(menuR, "GET")).json;
    expect(m.products).toHaveLength(99);
    sirniki = m.products.find((p: any) => p.name_uz === "Sirniki"); latte = m.products.find((p: any) => p.name_uz === "Latte");
  });
  beforeEach(async () => { sent.length = 0; await q("delete from rate_hits"); });

  it("kirishsiz va oddiy mijozga yopiq bo‘limlar", async () => {
    expect((await call(orders, "GET")).status).toBe(401);
    expect((await call(admin, "GET", { user: ali, params: { section: "orders" } })).status).toBe(403);
    expect((await move(crypto.randomUUID(), "done", {}, ali)).status).toBe(403);
  });
  it("til Telegramdan olinadi va o‘zgaradi", async () => {
    expect((await call(me, "GET", { user: ivan })).json.lang).toBe("ru");
    await call(me, "PATCH", { user: ivan, body: { lang: "uz" } }); expect((await call(me, "GET", { user: ivan })).json.lang).toBe("uz");
    await call(me, "PATCH", { user: ivan, body: { lang: "ru" } });
  });
  it("buyurtma: noto‘g‘ri narx, telefon va o‘tgan vaqt rad etiladi", async () => {
    expect((await make(ali, { total: 1 })).json.error).toBe("error.changed");
    expect((await make(ali, { phone: "12" })).json.error).toBe("error.phone");
    expect((await make(ali, { at: "2020-01-01 10:00" })).json.error).toBe("error.time");
    expect((await make(ali, { kind: "delivery" })).json.error).toBe("error.address");
    expect((await make(ali, { pay: "card" })).json.error).toBe("error.changed");
  });
  it("bir vaqtda ikki marta bosish bitta buyurtma yaratadi", async () => {
    const key = crypto.randomUUID(), [a, b] = await Promise.all([make(ali, { key }), make(ali, { key })]);
    expect(a.json.id).toBe(b.json.id); expect(sent.filter((s) => s.method === "sendMessage" && s.body.chat_id === "999")).toHaveLength(1);
    expect((await make(ivan, { key })).status).toBe(400); // begona kalit begona buyurtmani ko‘rsatmaydi
  });
  it("to‘liq yo‘l: ball yakunda bir marta yoziladi", async () => {
    const o = (await make(ali)).json, before = await points(501);
    expect((await move(o.id, "done")).status).toBe(409);
    for (const s of ["accepted", "ready"]) expect((await move(o.id, s)).status).toBe(200);
    const two = await Promise.all([move(o.id, "done"), move(o.id, "done")]);
    expect(two.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await points(501)) - before).toBe(2940);
    expect(sent.at(-1)!.body.text).toBeTruthy();
  });
  it("ball ishlatiladi, bekor qilinsa qaytadi", async () => {
    await q("update users set points=5000 where id=501");
    const o = (await make(ali, { usePoints: true, total: 93000 })).json;
    expect(await points(501)).toBe(0);
    expect((await call(order, "POST", { user: ivan, params: { id: o.id }, body: { cancel: true } })).status).toBe(404);
    expect((await call(order, "POST", { user: ali, params: { id: o.id }, body: { cancel: true } })).json.status).toBe("cancelled");
    expect(await points(501)).toBe(5000);
    expect((await call(order, "POST", { user: ali, params: { id: o.id }, body: { cancel: true } })).status).toBe(409);
    expect(await points(501)).toBe(5000);
  });
  it("yetkazish narxini admin kiritadi, karta cheki tasdiqlanadi", async () => {
    await set({ cardNumber: "8600 0000 0000 0000" });
    const o = (await make(ivan, { kind: "delivery", address: "Navoiy 1", pay: "card" })).json;
    const receipt = `/api/files/u/502/${crypto.randomUUID()}.jpg`, pay = (r: string) => call(order, "POST", { user: ivan, params: { id: o.id }, body: { receipt: r } });
    expect((await pay(receipt)).status).toBe(409); // summa hali noma’lum
    expect((await move(o.id, "accepted", { fee: 20000 })).json.total).toBe(118000);
    expect(sent.at(-1)!.body.text).toContain("подтверждён");
    expect((await pay(receipt.replace("502", "501"))).status).toBe(400);
    expect((await pay(receipt)).json.paid).toBe("review");
    const tap = (from: object) => call(hook, "POST", { headers: { "x-telegram-bot-api-secret-token": webhookSecret(TOKEN) }, body: { callback_query: { id: "1", from, data: `p:yes:${o.id}`, message: { message_id: 5, chat: { id: 999, type: "private" }, text: "chek" } } } });
    await tap(ali); expect((await one("select paid from orders where id=$1", [o.id]))!.paid).toBe("review");
    await tap(boss); expect((await one("select paid from orders where id=$1", [o.id]))!.paid).toBe("yes");
    expect(sent.map((s) => s.method)).toContain("editMessageText");
    await set({});
  });
  it("tugagan taom va yopiq kafe", async () => {
    await call(admin, "POST", { user: boss, params: { section: "available" }, body: { id: sirniki.id, available: false } });
    expect((await make(ali)).json.error).toBe("error.changed");
    await call(admin, "POST", { user: boss, params: { section: "available" }, body: { id: sirniki.id, available: true } });
    await set({ open: false }); expect((await make(ali)).json.error).toBe("error.closed"); await set({});
  });
  it("tort va stol so‘rovi", async () => {
    const at = (d: number) => `${tashkent(Date.now() + d * 864e5).slice(0, 10)} 12:00`;
    const cake = (d: number) => call(requests, "POST", { user: ali, body: { key: crypto.randomUUID(), kind: "cake", name: "Ali", phone: "901234567", data: { cake: "medovik", kg: 2, text: "Tabrik", at: at(d) } } });
    expect((await cake(1)).json.error).toBe("error.time"); expect((await cake(3)).status).toBe(200);
    const r = (await one("select * from requests where kind='cake'"))!;
    expect((await call(admin, "POST", { user: boss, params: { section: "requests" }, body: { id: r.id, to: "accepted", price: 300000, reply: "Tayyor bo‘ladi" } })).json.price).toBe(300000);
    expect(sent.at(-1)!.body.text).toContain("300");
    expect((await call(requests, "POST", { user: ali, body: { key: crypto.randomUUID(), kind: "table", name: "Ali", phone: "901234567", data: { guests: 4, at: at(2) } } })).status).toBe(200);
  });
  it("menyuni tahrirlash va qidiruv ma’lumotlari", async () => {
    const save = (x: object) => call(admin, "POST", { user: boss, params: { section: "products" }, body: { ...latte, ...x } });
    expect((await save({ variants: [{ uz: "", ru: "", price: 1000 }, { uz: "a", ru: "b", price: 2000 }] })).status).toBe(400);
    expect((await save({ sale: 10 })).status).toBe(200); expect((await save({})).status).toBe(200);
    for (const section of ["orders", "requests", "menu", "promos", "clients", "settings"]) for (const old of ["", "?old=1"]) expect((await call(admin, "GET", { user: boss, params: { section }, url: `http://x/api${old}` })).status, section).toBe(200);
  });
  it("ovozli salom faqat birinchi Start’da, bormasa oddiy xabar ketadi", async () => {
    const start = async (id: number, text = "/start") => { sent.length = 0; await call(hook, "POST", { headers: { "x-telegram-bot-api-secret-token": webhookSecret(TOKEN) }, body: { message: { message_id: 1, chat: { id, type: "private" }, from: { id, first_name: "Nodira" }, text } } }); return sent.map((s) => s.method); };
    expect(await start(701, "salom")).toEqual(["sendMessage"]);
    expect(await start(701)).toEqual(["sendVoice"]); expect(sent[0].body).toMatchObject({ voice: "https://test.uz/salom-uz.ogg" }); expect(sent[0].body.caption).toContain("Nodira"); expect(sent[0].body.reply_markup.inline_keyboard).toHaveLength(2);
    expect(await start(701)).toEqual(["sendMessage"]);
    replies[702] = [{ error_code: 400, description: "VOICE_MESSAGES_FORBIDDEN" }]; expect(await start(702)).toEqual(["sendVoice", "sendMessage"]);
    await set({ voice: false }); expect(await start(703)).toEqual(["sendMessage"]); await set({});
  });
  it("admin huquqini faqat admin beradi va o‘zinikini ololmaydi", async () => {
    const give = (user: object, id: number, admin: boolean) => call(admin_, "POST", { user, params: { section: "admins" }, body: { id, admin } });
    expect((await give(ivan, 502, true)).status).toBe(403);
    expect((await give(boss, 999, false)).json.error).toBe("error.self");
    expect((await give(boss, 502, true)).status).toBe(200); expect(sent.at(-1)!.body.chat_id).toBe(502);
    expect((await call(admin_, "GET", { user: ivan, params: { section: "orders" } })).status).toBe(200);
    await give(boss, 502, false); expect((await call(admin_, "GET", { user: ivan, params: { section: "orders" } })).status).toBe(403);
  });
  it("xabar yuborish: til, rad etgan, bloklagan, tezlik chegarasi va takror", async () => {
    const news = await import("@/app/api/admin/broadcasts/route"), { runBroadcast } = await import("@/lib/broadcast");
    const say = (user: object, x: object = {}) => call(news, "POST", { user, body: { key: crypto.randomUUID(), test: false, text_uz: "Medovik −20%", text_ru: "Медовик −20%", image: "", cat: "tort", ...x } });
    const tap = (user: object, data: string) => call(hook, "POST", { headers: { "x-telegram-bot-api-secret-token": webhookSecret(TOKEN) }, body: { callback_query: { id: "1", from: user, data, message: { message_id: 5, chat: { id: 1, type: "private" }, reply_markup: { inline_keyboard: [[{ text: "x", callback_data: "news:off" }]] } } } } });
    await q("delete from users where id not in (select user_id from orders union select user_id from requests) and id not in (501,502,999)");
    await q("update users set news=true, blocked=false"); for (const id of [601, 602, 603]) await q("insert into users(id, first_name) values ($1,'x')", [id]);
    expect((await say(ali)).status).toBe(403);
    expect((await say(boss, { image: "https://evil.example/a.jpg" })).status).toBe(400);
    expect((await say(boss, { test: true })).status).toBe(200); expect(sent.map((s) => s.body.chat_id)).toEqual([999, 999]);
    expect((await tap({ id: 601, first_name: "x" }, "news:off")).status).toBe(200); expect((await one("select news from users where id=601"))!.news).toBe(false);
    expect(sent.at(-1)!.body.reply_markup.inline_keyboard[0][0].callback_data).toBe("news:on");
    replies[602] = [{ error_code: 403, description: "blocked" }]; replies[603] = [{ error_code: 429, parameters: { retry_after: 1 } }];
    sent.length = 0; jobs.length = 0;
    const key = crypto.randomUUID(), [a, b] = await Promise.all([say(boss, { key }), say(boss, { key })]);
    expect(a.json.id).toBe(b.json.id); expect((await say(boss)).json.error).toBe("error.newsBusy");
    const total = (await one<{ n: number }>("select count(*)::int n from broadcast_to where broadcast_id=$1", [a.json.id]))!.n;
    await Promise.all(jobs.splice(0).map((j) => j())); // ikki jarayondan faqat biri yuboradi
    const to = sent.filter((s) => s.method === "sendMessage").map((s) => Number(s.body.chat_id));
    expect(to).not.toContain(601); expect(to.filter((x) => x === 603)).toHaveLength(2); expect(to.filter((x) => x === 501)).toHaveLength(1); expect(to).toHaveLength(total + 1);
    expect(sent.find((s) => Number(s.body.chat_id) === 502)!.body.text).toBe("Медовик −20%");
    const seen = (await call(news, "GET", { user: boss })).json;
    expect(seen.list[0]).toMatchObject({ status: "done", total, sent: total - 1, failed: 1 }); expect(seen.audience).toBe(total - 1);
    const c = (await say(boss)).json.id; jobs.length = 0; sent.length = 0;
    await call(news, "POST", { user: boss, body: { stop: c } }); await runBroadcast(c); expect(sent).toHaveLength(0);
    const d = (await say(boss)).json.id; jobs.length = 0; await runBroadcast(d, 0); // vaqt tugadi: panel davom ettiradi
    await call(news, "GET", { user: boss }); expect(jobs).toHaveLength(1); await jobs[0]();
    expect((await one("select status from broadcasts where id=$1", [d]))!.status).toBe("done");
  });
  it("bot: maxfiy kalit, salom va egalik havolasi", async () => {
    const msg = (from: any, text: string, key = webhookSecret(TOKEN)) => call(hook, "POST", { headers: { "x-telegram-bot-api-secret-token": key }, body: { message: { message_id: 1, chat: { id: from.id, type: "private" }, from, text } } });
    expect((await msg(ali, "/start", "x")).status).toBe(401);
    await msg(ivan, "/start"); expect(sent.at(-1)!.body.caption).toContain("Здравствуйте"); expect(sent.at(-1)!.body.voice).toBe("https://test.uz/salom-ru.ogg");
    const code = "a".repeat(32); process.env.ADMIN_CLAIM_HASH = crypto.createHash("sha256").update(code).digest("hex");
    await msg(ali, `/start admin_${"b".repeat(32)}`); expect((await call(me, "GET", { user: ali })).json.is_admin).toBe(false);
    await msg(ali, `/start admin_${code}`); expect((await call(me, "GET", { user: ali })).json.is_admin).toBe(true);
    await msg(ivan, `/start admin_${code}`); expect((await call(me, "GET", { user: ivan })).json.is_admin).toBe(false);
  });
});
