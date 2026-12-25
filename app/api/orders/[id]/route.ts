import { z } from "zod";
import { ApiError, authed, notFound } from "@/lib/api";
import { one } from "@/lib/db";
import { formatSum } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { moveOrder, openButton, tellAdmins } from "@/lib/orders";
import { ownPhoto } from "@/lib/storage";
import type { Order } from "@/lib/types";
type P = { id: string };
export const GET = authed<P>(async ({ params, user }) => {
  const o = await one<Order>("select * from orders where id=$1 and user_id=$2", [params.id, user.id]);
  if (!o) throw notFound();
  return o;
});
export const POST = authed<P>(async ({ req, params, user }) => {
  const b = z.union([z.object({ cancel: z.literal(true) }), z.object({ receipt: z.string().min(1).max(500) })]).parse(await req.json());
  if ("cancel" in b) return moveOrder(params.id, "cancelled", { userId: user.id });
  ownPhoto(b.receipt, user.id);
  const o = await one<Order>("update orders set receipt=$3, paid='review' where id=$1 and user_id=$2 and pay='card' and paid in ('no','rejected') and status not in ('cancelled') and (kind='pickup' or delivery_fee is not null) returning *", [params.id, user.id, b.receipt]);
  if (!o) throw new ApiError(409, "error.late");
  const t = translator("uz");
  await tellAdmins(`${t("adm.newReceipt", { n: o.number, sum: formatSum(o.total) })}\n${o.receipt}`, [[{ text: t("adm.paidYes"), callback_data: `p:yes:${o.id}` }, { text: t("adm.paidNo"), callback_data: `p:rejected:${o.id}` }], openButton(t("adm.title"), "/admin")]);
  return o;
});
