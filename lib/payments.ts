import { ApiError } from "./api";
import { one } from "./db";
import { tellUser } from "./orders";
import { getSettings } from "./settings";
import type { Order } from "./types";
export async function reviewReceipt(id: string, to: "yes" | "rejected") {
  const o = await one<Order>("update orders set paid=$2 where id=$1 and paid='review' returning *", [id, to]);
  if (!o) throw new ApiError(409, "error.late");
  const { phone } = await getSettings();
  await tellUser(o.user_id, (t) => t(`bot.paid.${to}`, { n: o.number, phone }), `/orders/${o.id}`);
  return o;
}
