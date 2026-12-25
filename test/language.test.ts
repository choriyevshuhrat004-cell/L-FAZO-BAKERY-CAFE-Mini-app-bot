import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ru } from "@/lib/i18n/ru";
import { uz } from "@/lib/i18n/uz";
import menu from "@/lib/menu.json";
const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const uzTexts = [...Object.entries(uz), ...menu.categories.map((c) => [c.slug, c.uz]), ...menu.products.flatMap((p) => [[p.ru, p.uz], [p.ru, p.desc_uz], ...p.variants.map((v) => [p.ru, v.uz])]), ...menu.promos.flatMap((p) => [[p.cat, p.title_uz], [p.cat, p.text_uz]])];
const vars = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join();
describe("matnlar", () => {
  it("o‘zbekchada kirill harfi va noto‘g‘ri tutuq belgisi yo‘q", () => {
    expect(uzTexts.filter(([, v]) => /[\u0400-\u04FF]|'|[oOgG][’`´ʻ]|[^oOgG\s(“«]‘/.test(v))).toEqual([]);
  });
  it("mijoz ko‘radigan hamma matnning ruschasi bor va o‘zgaruvchilari bir xil", () => {
    const need = Object.keys(uz).filter((k) => !/^(adm|set)\.|^bot\.admin/.test(k));
    expect(need.filter((k) => !(k in ru))).toEqual([]);
    expect(Object.entries(ru).filter(([k, v]) => vars(v!) !== vars(uz[k as keyof typeof uz])).map(([k]) => k)).toEqual([]);
  });
  it("sahifa kodida lug‘atdan tashqari matn yo‘q", () => {
    const bad = [...walk("app"), ...walk("components")].filter((f) => f.endsWith(".tsx")).flatMap((f) => [...fs.readFileSync(f, "utf8").matchAll(/(?:aria-label|alt|title|label)="([^"]+)"/g)].map((m) => `${f}: ${m[1]}`));
    expect(bad).toEqual([]);
  });
  it("menyudagi rasmlar bor va narxlar to‘g‘ri ko‘rinishda", () => {
    for (const p of menu.products) { if (p.image) expect(fs.existsSync(`public${p.image}`), p.uz).toBe(true); for (const v of p.variants) expect(v.price % 1000 === 0 && v.price >= 10000).toBe(true); }
  });
});
