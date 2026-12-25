import { z } from "zod";
import { authed } from "@/lib/api";
import { q } from "@/lib/db";
export const GET = authed(async ({ user }) => user);
export const PATCH = authed(async ({ req, user }) => {
  const b = z.object({ lang: z.enum(["uz", "ru"]).optional(), news: z.boolean().optional() }).parse(await req.json());
  await q("update users set lang=coalesce($2,lang), news=coalesce($3,news) where id=$1", [user.id, b.lang ?? null, b.news ?? null]);
});
