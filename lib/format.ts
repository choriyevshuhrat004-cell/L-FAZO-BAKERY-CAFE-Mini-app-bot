import type { Lang } from "./i18n";
const MONTHS = {
  uz: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"],
  ru: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
};
const DAYS = { uz: ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"], ru: ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"] };
const TASHKENT = 5 * 3600_000;

export const formatSum = (n: number, lang: Lang = "uz") => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0")}\u00a0${lang === "ru" ? "сум" : "so‘m"}`;
/** Toshkent vaqti bo‘yicha "2027-05-15 14:30" */
export const tashkent = (at = Date.now()) => new Date(at + TASHKENT).toISOString().slice(0, 16).replace("T", " ");
/** "2027-05-15" yoki "2027-05-15 14:30" → 15-may, shanba, 14:30 */
export function formatDay(s: string, lang: Lang = "uz", weekday = true) {
  const [date, time] = s.split(" ");
  const [y, m, d] = date.split("-").map(Number);
  const wd = weekday ? `, ${DAYS[lang][new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}` : "";
  return `${lang === "ru" ? `${d} ${MONTHS.ru[m - 1]}` : `${d}-${MONTHS.uz[m - 1]}`}${wd}${time ? `, ${time}` : ""}`;
}
export const formatStamp = (iso: string, lang: Lang = "uz") => formatDay(tashkent(new Date(iso).getTime()), lang, false);
/** Bugundan boshlab keyingi kunlar. */
export const nextDays = (from: number, count: number) => Array.from({ length: count }, (_, i) => tashkent(Date.now() + (from + i) * 864e5).slice(0, 10));
/** Yangi yil mavsumi (1-dekabrdan 14-yanvargacha): kutilayotgan yoki yangi kelgan yil, aks holda null. */
export function newYearOf(day: string) {
  const [y, m, d] = day.slice(0, 10).split("-").map(Number);
  return m === 12 ? y + 1 : m === 1 && d <= 14 ? y : null;
}
/** Qish: dekabr, yanvar, fevral. */
export const isWinter = (day: string) => ["12", "01", "02"].includes(day.slice(5, 7));
export const TIMES = Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
