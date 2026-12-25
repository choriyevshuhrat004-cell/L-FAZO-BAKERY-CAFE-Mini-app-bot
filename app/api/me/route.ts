import { z } from "zod";
import { authed } from "@/lib/api";
import { q } from "@/lib/db";
export const GET = authed(async ({ user }) => user);
export const PATCH = authed(async ({ req, user }) => {
  const { lang } = z.object({ lang: z.enum(["uz", "ru"]) }).parse(await req.json());
  await q("update users set lang=$2 where id=$1", [user.id, lang]);
});
