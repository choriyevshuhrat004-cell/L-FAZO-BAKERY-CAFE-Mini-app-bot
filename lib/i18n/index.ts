import { ru } from "./ru";
import { uz } from "./uz";
export type TextKey = keyof typeof uz;
export type Lang = "uz" | "ru";
export type T = ((key: TextKey, vars?: Record<string, string | number>) => string) & { lang: Lang };
export const toLang = (s?: string | null): Lang => (s?.startsWith("ru") ? "ru" : "uz");
export function translator(lang: Lang): T {
  const dict: Partial<Record<TextKey, string>> = lang === "ru" ? ru : uz;
  const t = (key: TextKey, vars?: Record<string, string | number>) => {
    const text = dict[key] ?? uz[key];
    return vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : text;
  };
  return Object.assign(t, { lang });
}
/** {name_uz, name_ru} yoki {uz, ru} dan kerakli tildagisini oladi. */
export const pick = (o: object, lang: Lang, field = "") => (o as Record<string, string>)[field ? `${field}_${lang}` : lang];
