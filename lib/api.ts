import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { allow, NotConfigured, one } from "./db";
import { toLang, type Lang, type TextKey } from "./i18n";
import { isAdmin, verifyInitData, type TgUser } from "./telegram";

/** Mijozga matn emas, i18n kaliti qaytadi. */
export class ApiError extends Error {
  constructor(public status: number, public key: TextKey) { super(key); }
}
export const notFound = () => new ApiError(404, "error.notFound");
export type User = { id: number; first_name: string; lang: Lang; phone: string; address: string; points: number; is_admin: boolean; news: boolean };

export async function respond(fn: () => Promise<unknown>) {
  try {
    const r = await fn();
    return r instanceof Response ? r : NextResponse.json(r ?? { ok: true });
  } catch (e) {
    if (e instanceof ApiError) return NextResponse.json({ error: e.key }, { status: e.status });
    if (e instanceof ZodError || e instanceof SyntaxError) return NextResponse.json({ error: "error.invalid" }, { status: 400 });
    if (e instanceof NotConfigured) return NextResponse.json({ error: "error.setup" }, { status: 503 });
    if ((e as { code?: string }).code === "22P02") return NextResponse.json({ error: "error.notFound" }, { status: 404 });
    console.error(e);
    return NextResponse.json({ error: "error.generic" }, { status: 500 });
  }
}
/** Til birinchi kirishda Telegram tilidan olinadi, keyin mijoz o‘zi o‘zgartiradi. */
export async function upsertUser(u: TgUser): Promise<User> {
  const r = (await one(
    `insert into users(id, first_name, last_name, username, lang) values ($1,$2,$3,$4,$5)
     on conflict (id) do update set first_name=$2, last_name=$3, username=$4, last_seen_at=now() returning *`,
    [u.id, u.first_name ?? "", u.last_name ?? "", u.username ?? null, toLang(u.language_code)],
  ))!;
  return { ...r, id: Number(r.id), is_admin: r.is_admin || isAdmin(u.id) } as User;
}
type Handler<P> = (a: { req: Request; params: P; user: User }) => Promise<unknown>;
export function authed<P = Record<string, never>>(fn: Handler<P>, opts: { admin?: boolean } = {}) {
  return (req: Request, ctx: { params: Promise<P> }) =>
    respond(async () => {
      const token = process.env.TELEGRAM_BOT_TOKEN;
      if (!token) throw new ApiError(503, "error.setup");
      const tgUser = verifyInitData((req.headers.get("authorization") ?? "").replace(/^tma /, ""), token);
      if (!tgUser) throw new ApiError(401, "error.auth");
      const user = await upsertUser(tgUser);
      if (opts.admin && !user.is_admin) throw new ApiError(403, "error.forbidden");
      return fn({ req, params: await ctx.params, user });
    });
}
export async function limit(key: string, n: number, minutes: number) {
  if (!(await allow(key, n, minutes))) throw new ApiError(429, "error.rate");
}
