import { z } from "zod";
import { ApiError, authed, limit } from "@/lib/api";
import { one, q } from "@/lib/db";
import { tashkent } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { openButton, reqText, tellAdmins } from "@/lib/orders";
import { cleanPhone } from "@/lib/phone";
import { getSettings } from "@/lib/settings";
import { ownPhoto } from "@/lib/storage";
import type { Req } from "@/lib/types";

const at = z.string().regex(/^\d{4}-\d\d-\d\d \d\d:\d\d$/), comment = z.string().trim().max(500).default("");
const base = { key: z.uuid(), name: z.string().trim().max(60), phone: z.string().max(30) };
const body = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("cake"), ...base, data: z.object({ cake: z.enum(["napoleon", "medovik", "zaxer", "other"]), kg: z.number().min(1).max(20), text: z.string().trim().max(100).default(""), photo: z.string().max(500).default(""), at, comment }) }),
  z.object({ kind: z.literal("table"), ...base, data: z.object({ guests: z.number().int().min(1).max(50), at, comment }) }),
]);
export const POST = authed(async ({ req, user }) => {
  const b = body.parse(await req.json());
  if (!b.name) throw new ApiError(400, "error.name");
  const phone = cleanPhone(b.phone);
  if (!phone) throw new ApiError(400, "error.phone");
  const from = b.kind === "cake" ? tashkent(Date.now() + (await getSettings()).cakeDays * 864e5).slice(0, 10) : tashkent();
  if (b.data.at < from || b.data.at > tashkent(Date.now() + 62 * 864e5)) throw new ApiError(400, "error.time");
  if (b.kind === "cake") ownPhoto(b.data.photo, user.id);
  await limit(`request:${user.id}`, 10, 60);
  const r = await one<Req>("insert into requests(client_key,user_id,kind,name,phone,data) values ($1,$2,$3,$4,$5,$6) on conflict (client_key) do nothing returning *", [b.key, user.id, b.kind, b.name, phone, JSON.stringify(b.data)]);
  if (!r) return; // takroriy bosish
  await q("update users set phone=$2 where id=$1", [user.id, phone]);
  const t = translator("uz");
  // Tortga narx aytiladi, shuning uchun u panelda qabul qilinadi.
  const quick = r.kind === "table" ? [[{ text: t("adm.accept"), callback_data: `r:accepted:${r.id}` }, { text: t("adm.reject"), callback_data: `r:cancelled:${r.id}` }]] : [];
  await tellAdmins(reqText(r), [...quick, openButton(t("adm.title"), "/admin?tab=requests")]);
});
