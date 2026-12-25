import seed from "./menu.json";
import { hasDb, q } from "./db";
import { getSettings } from "./settings";
import { botUsername } from "./telegram";
import type { Category, Menu, Product, Promo } from "./types";

export const PRODUCTS = "select p.id, category_id, c.slug cat, p.name_uz, p.name_ru, desc_uz, desc_ru, image, variants, sale, hit, available from products p join categories c on c.id=p.category_id where not p.deleted";

/** Baza ulanmagan bo‘lsa ham menyu ko‘rinadi (buyurtma berib bo‘lmaydi). */
function fallback() {
  const categories: Category[] = seed.categories.map((c, i) => ({ id: i + 1, slug: c.slug, name_uz: c.uz, name_ru: c.ru, active: true, sort: i }));
  const products: Product[] = seed.products.map(({ uz, ru, ...p }, i) => ({ ...p, id: i + 1, name_uz: uz, name_ru: ru, category_id: categories.find((c) => c.slug === p.cat)!.id, sale: 0, available: true }));
  return { categories, products, promos: seed.promos.map((p, i) => ({ ...p, id: i + 1, active: true })) as Promo[] };
}
export async function getMenu(): Promise<Menu> {
  const [settings, bot] = await Promise.all([getSettings(), botUsername()]);
  if (!hasDb()) return { ...fallback(), settings, bot };
  const [categories, products, promos] = await Promise.all([
    q<Category>("select id, slug, name_uz, name_ru, active, sort from categories where active order by sort, id"),
    q<Product>(`${PRODUCTS} and c.active order by p.sort, p.id`),
    q<Promo>("select id, title_uz, title_ru, text_uz, text_ru, image, cat, active from promos where active order by id desc"),
  ]);
  return { categories, products, promos, settings, bot };
}
