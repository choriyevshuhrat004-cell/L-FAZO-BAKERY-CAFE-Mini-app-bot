import type { Variant } from "./pricing";
import type { Settings } from "./settings";
export type Category = { id: number; slug: string; name_uz: string; name_ru: string; active: boolean; sort: number };
export type Product = { id: number; category_id: number; cat: string; name_uz: string; name_ru: string; desc_uz: string; desc_ru: string; image: string; variants: Variant[]; sale: number; hit: boolean; available: boolean };
export type Promo = { id: number; title_uz: string; title_ru: string; text_uz: string; text_ru: string; image: string; cat: string; active: boolean };
export type Menu = { categories: Category[]; products: Product[]; promos: Promo[]; settings: Settings; bot: string | null };
export type OrderItem = { id: number; variant: number; name_uz: string; name_ru: string; v_uz: string; v_ru: string; price: number; qty: number };
export type OrderStatus = "new" | "accepted" | "ready" | "done" | "cancelled";
export type Order = {
  id: string; number: number; user_id: string; kind: "delivery" | "pickup"; items: OrderItem[]; subtotal: number; discount: number; delivery_fee: number | null;
  points_used: number; points_earned: number; total: number; name: string; phone: string; address: string; lat: number | null; lng: number | null; wanted_at: string; comment: string;
  pay: "cash" | "card"; paid: "no" | "review" | "yes" | "rejected"; receipt: string; status: OrderStatus; created_at: string;
};
export type ReqStatus = "new" | "accepted" | "done" | "cancelled";
export type CakeData = { cake: "napoleon" | "medovik" | "zaxer" | "other"; kg: number; text: string; photo: string; at: string; comment: string };
export type TableData = { guests: number; at: string; comment: string };
export type Req = { id: string; number: number; user_id: string; name: string; phone: string; price: number | null; reply: string; status: ReqStatus; created_at: string } & ({ kind: "cake"; data: CakeData } | { kind: "table"; data: TableData });
