import { describe, expect, it } from "vitest";
import { isWinter, newYearOf } from "@/lib/format";
import { cleanPhone } from "@/lib/phone";
import { quote, salePrice, type Rules } from "@/lib/pricing";
const r: Rules = { deliveryFee: 15000, freeFrom: 200000, minOrder: 50000, cashback: 3, maxPoints: 30, coffeeDeal: true };
const sandwich = { price: 59000, qty: 1, cat: "sendvich" }, latte = { price: 39000, qty: 2, cat: "kofe" }, espresso = { price: 22000, qty: 1, cat: "kofe" };
it("yangi yil bezagi mavsumda chiqadi", () => {
  expect(["2026-11-30", "2026-12-01", "2026-12-31 23:59", "2027-01-14", "2027-01-15"].map(newYearOf)).toEqual([null, 2027, 2027, 2027, null]);
  expect(["2026-11-30", "2026-12-01", "2027-02-28", "2027-03-01"].map(isWinter)).toEqual([false, true, true, false]);
});
describe("narx hisobi", () => {
  it("bitta sendvich bitta eng qimmat kofega 50% beradi", () => {
    const c = quote([sandwich, espresso, latte], r, { kind: "pickup", points: 0 });
    expect([c.subtotal, c.discount, c.total]).toEqual([159000, 19500, 139500]);
    expect(quote([sandwich, latte], { ...r, coffeeDeal: false }, { kind: "pickup", points: 0 }).discount).toBe(0);
  });
  it("ball 30% dan oshmaydi, keshbek to‘langan summadan", () => {
    const c = quote([latte], r, { kind: "pickup", points: 999999 });
    expect([c.points, c.total, c.earned]).toEqual([23400, 54600, 1638]);
  });
  it("yetkazish: pullik, bepul va noma’lum", () => {
    const fee = (x: Partial<Rules>, qty = 1) => quote([{ ...sandwich, qty }], { ...r, ...x }, { kind: "delivery", points: 0 });
    expect(fee({}).total).toBe(74000); expect(fee({}, 4).fee).toBe(0);
    expect(fee({ deliveryFee: null, freeFrom: null })).toMatchObject({ fee: null, total: 59000 });
    expect(fee({ minOrder: 60000 }).belowMin).toBe(true);
  });
  it("chegirma 100 so‘mgacha yaxlitlanadi", () => expect(salePrice(39000, 15)).toBe(33200));
  it("telefon", () => {
    expect(cleanPhone("90 123-45-67")).toBe("+998901234567"); expect(cleanPhone("+998 90 123 45 67")).toBe("+998901234567");
    expect(cleanPhone("998 90 123")).toBeNull(); expect(cleanPhone("12345")).toBeNull();
  });
});
