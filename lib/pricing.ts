/** Narx hisobi bitta joyda: savatda ko‘rsatiladi, serverda qayta hisoblanadi. Hamma summa so‘mda, butun son. */
export type Variant = { uz: string; ru: string; price: number };
export type Rules = {
  deliveryFee: number | null; freeFrom: number | null; minOrder: number;
  cashback: number; maxPoints: number; coffeeDeal: boolean;
};
export type Line = { price: number; qty: number; cat: string };

export const salePrice = (price: number, sale: number) => (sale ? Math.round((price * (100 - sale)) / 100 / 100) * 100 : price);

export function quote(lines: Line[], r: Rules, o: { kind: "delivery" | "pickup"; points: number }) {
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  // Aksiya: har bir sendvich bitta kofega 50% chegirma beradi, eng qimmat kofedan boshlab.
  let discount = 0;
  if (r.coffeeDeal) {
    let n = lines.filter((l) => l.cat === "sendvich").reduce((s, l) => s + l.qty, 0);
    for (const l of lines.filter((l) => l.cat === "kofe").sort((a, b) => b.price - a.price)) {
      const k = Math.min(n, l.qty);
      discount += Math.floor(l.price / 2) * k;
      n -= k;
    }
  }
  const food = subtotal - discount;
  const pointsMax = Math.floor((food * r.maxPoints) / 100);
  const points = Math.max(0, Math.min(o.points, pointsMax));
  const fee = o.kind === "pickup" ? 0 : r.freeFrom !== null && food >= r.freeFrom ? 0 : r.deliveryFee;
  return { subtotal, discount, points, fee, total: food - points + (fee ?? 0), earned: Math.floor(((food - points) * r.cashback) / 100), belowMin: o.kind === "delivery" && food < r.minOrder };
}
