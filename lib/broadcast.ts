import { one, q } from "./db";
import { toLang, translator, type Lang } from "./i18n";
import { openButton } from "./orders";
import { appUrl, tgCall } from "./telegram";

export type Message = { text_uz: string; text_ru: string; image: string; cat: string };
/** Telegram soniyasiga 30 tagacha ruxsat beradi; qolgani buyurtma xabarlariga. */
const BATCH = 20, LEASE = 60;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const newsButton = (lang: Lang, on: boolean) => [{ text: translator(lang)(on ? "bot.newsOff" : "bot.newsOn"), callback_data: on ? "news:off" : "news:on" }];
export const newsKeyboard = (lang: Lang, on: boolean, cat: string) => ({ inline_keyboard: [openButton(translator(lang)("bot.order"), cat ? `/menu?c=${cat}` : "/menu"), newsButton(lang, on)] });

export function sendNews(chat_id: string | number, lang: Lang, m: Message) {
  const text = (lang === "ru" && m.text_ru) || m.text_uz, reply_markup = newsKeyboard(lang, true, m.cat);
  return m.image
    ? tgCall("sendPhoto", { chat_id, photo: m.image.startsWith("/") ? appUrl() + m.image : m.image, caption: text, reply_markup }, 15000)
    : tgCall("sendMessage", { chat_id, text, reply_markup });
}

/**
 * Navbatdagi mijozlarga to‘da-to‘da yuboradi. Bir vaqtda bitta jarayon ishlaydi (lease_until).
 * Mijoz yuborishdan oldin belgilanadi: jarayon uzilib qolsa ham hech kimga ikki marta bormaydi.
 */
export async function runBroadcast(id: string, budget = 240_000, pace = 1000) {
  const end = Date.now() + budget;
  const m = await one<Message>(`update broadcasts set lease_until=now()+make_interval(secs => $2) where id=$1 and status='sending' and (lease_until is null or lease_until<now()) returning *`, [id, LEASE]);
  if (!m) return;
  let hold = 0;
  while (Date.now() < end) {
    const started = Date.now();
    if (!(await one(`update broadcasts set lease_until=now()+make_interval(secs => $2) where id=$1 and status='sending' returning id`, [id, LEASE]))) return; // to‘xtatildi
    const batch = await q<{ user_id: string; lang: string }>(
      `with b as (select user_id from broadcast_to where broadcast_id=$1 and state='wait' limit $2),
            s as (update broadcast_to t set state='sent' from b where t.broadcast_id=$1 and t.user_id=b.user_id returning t.user_id)
       select s.user_id, u.lang from s join users u on u.id=s.user_id where u.news`, [id, BATCH]);
    if (!batch.length) {
      // Shu orada rad etganlar batch’ga tushmaydi, shuning uchun navbat rostdan tugaganini tekshiramiz.
      if (await one("select 1 from broadcast_to where broadcast_id=$1 and state='wait' limit 1", [id])) continue;
      await q("update broadcasts set status='done', lease_until=null where id=$1 and status='sending'", [id]);
      return;
    }
    const res = await Promise.all(batch.map(async (u) => ({ id: u.user_id, r: await sendNews(u.user_id, toLang(u.lang), m) })));
    const pick = (f: (r: (typeof res)[number]["r"]) => boolean) => res.filter((x) => f(x.r)).map((x) => x.id);
    const later = pick((r) => r.code === 429), failed = pick((r) => !r.ok && r.code !== 429), gone = pick((r) => r.code === 403);
    if (later.length) await q("update broadcast_to set state='wait' where broadcast_id=$1 and user_id=any($2::bigint[])", [id, later]);
    if (failed.length) await q("update broadcast_to set state='failed' where broadcast_id=$1 and user_id=any($2::bigint[])", [id, failed]);
    if (gone.length) await q("update users set blocked=true where id=any($1::bigint[])", [gone]);
    const wait = Math.max(0, ...res.map((x) => x.r.retry)) * 1000;
    if (wait && (wait > (LEASE - 20) * 1000 || Date.now() + wait > end)) { hold = wait / 1000; break; }
    await sleep(Math.max(wait, pace - (Date.now() - started)));
  }
  // Vaqt tugadi: qolganini keyingi jarayon davom ettiradi.
  await q("update broadcasts set lease_until=now()+make_interval(secs => $2) where id=$1", [id, hold]);
}
