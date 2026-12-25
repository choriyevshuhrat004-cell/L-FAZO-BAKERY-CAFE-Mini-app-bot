import crypto from "node:crypto";
import { ApiError, respond, upsertUser } from "@/lib/api";
import { newsButton } from "@/lib/broadcast";
import { one, q } from "@/lib/db";
import { toLang, translator, type TextKey } from "@/lib/i18n";
import { moveOrder, moveReq, openButton, statusKey } from "@/lib/orders";
import { reviewReceipt } from "@/lib/payments";
import type { OrderStatus } from "@/lib/types";
import { getSettings } from "@/lib/settings";
import { appUrl, tg, webhookSecret, type TgUser } from "@/lib/telegram";

type Msg = { message_id: number; chat: { id: number; type: string }; from?: TgUser; text?: string; reply_markup?: { inline_keyboard: { callback_data?: string }[][] } };
type Update = { message?: Msg; callback_query?: { id: string; from: TgUser; data?: string; message?: Msg } };

/** Mijoz aksiya xabarlarini o‘chirdi yoki qayta yoqdi. */
async function onNews(c: NonNullable<Update["callback_query"]>) {
  const on = c.data === "news:on", { lang } = await upsertUser(c.from);
  await q("update users set news=$2 where id=$1", [c.from.id, on]);
  await tg("answerCallbackQuery", { callback_query_id: c.id, text: translator(lang)(on ? "bot.newsOnDone" : "bot.newsOffDone"), show_alert: true });
  const rows = c.message?.reply_markup?.inline_keyboard;
  if (c.message && rows) await tg("editMessageReplyMarkup", { chat_id: c.message.chat.id, message_id: c.message.message_id, reply_markup: { inline_keyboard: rows.map((r) => (r[0]?.callback_data?.startsWith("news:") ? newsButton(lang, on) : r)) } });
}
/** Admin xabardagi tugmani bosdi: holat o‘zgaradi va xabar ostiga natija yoziladi. */
async function onButton(c: NonNullable<Update["callback_query"]>) {
  const t = translator("uz");
  const m = c.data?.match(/^([orp]):(accepted|ready|done|cancelled|yes|rejected):([0-9a-f-]{36})$/);
  let text = "", next: object[][] = [];
  try {
    if (!m || !(await upsertUser(c.from)).is_admin) throw new ApiError(403, "error.forbidden");
    const [, kind, to, id] = m;
    if (kind === "p" && (to === "yes" || to === "rejected")) text = t(`paid.${(await reviewReceipt(id, to)).paid}`);
    else if (kind === "r" && (to === "accepted" || to === "cancelled")) text = t(`req.${(await moveReq(id, to, null, "")).status}`);
    else if (kind === "o" && to !== "yes" && to !== "rejected") {
      const o = await moveOrder(id, to as OrderStatus);
      text = t(statusKey(o));
      const step = o.status === "accepted" ? ["ready", o.kind === "delivery" ? "adm.toWay" : "adm.toReady"] : o.status === "ready" ? ["done", "adm.toDone"] : null;
      if (step) next = [[{ text: t(step[1] as TextKey), callback_data: `o:${step[0]}:${o.id}` }]];
    } else throw new ApiError(400, "error.invalid");
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    await tg("answerCallbackQuery", { callback_query_id: c.id, text: t(e.key), show_alert: true });
    return;
  }
  await tg("answerCallbackQuery", { callback_query_id: c.id, text });
  if (c.message?.text) await tg("editMessageText", { chat_id: c.message.chat.id, message_id: c.message.message_id, text: `${c.message.text}\n\n➜ ${text}`, reply_markup: { inline_keyboard: [...next, openButton(t("adm.title"), "/admin")] } });
}

export const POST = (req: Request) =>
  respond(async () => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const got = Buffer.from(req.headers.get("x-telegram-bot-api-secret-token") ?? ""), want = Buffer.from(token ? webhookSecret(token) : "");
    if (!token || got.length !== want.length || !crypto.timingSafeEqual(got, want)) return new Response(null, { status: 401 });
    const u = (await req.json()) as Update;
    if (u.callback_query?.data === "news:on" || u.callback_query?.data === "news:off") return void (await onNews(u.callback_query));
    if (u.callback_query) return void (await onButton(u.callback_query));
    const msg = u.message;
    if (!msg?.from || msg.chat.type !== "private") return;
    // Baza vaqtincha ishlamasa ham bot javob beraveradi.
    const user = await upsertUser(msg.from).catch((e) => { console.error("upsert", e.message); return null; });
    if (user) await q("update users set blocked=false where id=$1 and blocked", [user.id]); // botga qaytdi
    const t = translator(user?.lang ?? toLang(msg.from.language_code)), chat_id = msg.chat.id;

    // Bir martalik egalik havolasi: Vercel’da kodning faqat xeshi turadi, admin paydo bo‘lgach ishlamaydi.
    const code = msg.text?.match(/^\/start admin_([\w-]{20,60})$/)?.[1], hash = process.env.ADMIN_CLAIM_HASH;
    if (code && hash && crypto.createHash("sha256").update(code).digest("hex") === hash) {
      const ok = await one("update users set is_admin=true where id=$1 and not exists (select 1 from users where is_admin) returning id", [msg.from.id]);
      await tg("sendMessage", { chat_id, text: t(ok ? "bot.adminYes" : "bot.adminUsed"), reply_markup: ok ? { inline_keyboard: [openButton(t("adm.title"), "/admin")] } : undefined });
      return;
    }
    const text = t("bot.welcome", { name: msg.from.first_name }), reply_markup = { inline_keyboard: [openButton(t("bot.order"), "/menu"), [...openButton(t("bot.cake"), "/cake"), ...openButton(t("bot.table"), "/table")]] };
    // Birinchi Start: ovozli salom, matn va tugmalar uning ostida. Ovoz bormasa (mijoz taqiqlagan bo‘lishi mumkin), oddiy xabar ketadi.
    if (user && msg.text?.startsWith("/start") && (await getSettings()).voice && (await one("update users set greeted=true where id=$1 and not greeted returning id", [user.id])))
      if (await tg("sendVoice", { chat_id, voice: `${appUrl()}/salom-${user.lang}.ogg`, caption: text, reply_markup }, 15000)) return;
    await tg("sendMessage", { chat_id, text, reply_markup });
  });
