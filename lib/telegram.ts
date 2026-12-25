import crypto from "node:crypto";

export type TgUser = { id: number; first_name: string; last_name?: string; username?: string; language_code?: string };

const MAX_AGE = 24 * 60 * 60;

/** Telegram initData imzosini tekshiradi: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app */
export function verifyInitData(initData: string, botToken: string, now = Date.now() / 1000): TgUser | null {
  if (!initData || !botToken) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get("hash") ?? "";
  p.delete("hash");
  const check = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const mine = crypto.createHmac("sha256", secret).update(check).digest();
  const theirs = Buffer.from(hash, "hex");
  if (theirs.length !== mine.length || !crypto.timingSafeEqual(theirs, mine)) return null;
  const age = now - Number(p.get("auth_date"));
  if (!(age < MAX_AGE)) return null;
  try {
    const u = JSON.parse(p.get("user") ?? "null");
    return u && Number.isSafeInteger(u.id) ? u : null;
  } catch {
    return null;
  }
}

/** Webhook kaliti bot tokenidan hosil qilinadi — alohida sir saqlash shart emas (scripts/setup.mjs bilan bir xil). */
export function webhookSecret(token: string) {
  return crypto.createHmac("sha256", token).update("lefazo-webhook").digest("hex");
}

export function isAdmin(id: number) {
  return (process.env.ADMIN_TELEGRAM_IDS ?? "").split(",").map((s) => s.trim()).includes(String(id));
}
export function adminIds() {
  return (process.env.ADMIN_TELEGRAM_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

export type TgResult<T = unknown> = { ok: boolean; result: T | null; code: number; retry: number };
/** code: Telegram xato kodi (0 — javob kelmadi); retry: necha soniyadan keyin qayta urinish mumkin. */
export async function tgCall<T = unknown>(method: string, body: Record<string, unknown> | FormData, timeout = 8000): Promise<TgResult<T>> {
  const token = process.env.TELEGRAM_BOT_TOKEN, none = { ok: false, result: null, code: 0, retry: 0 };
  if (!token) return none;
  try {
    const form = body instanceof FormData;
    const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: form ? undefined : { "content-type": "application/json" },
      body: form ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
    const j = await r.json();
    if (j.ok) return { ok: true, result: j.result as T, code: 200, retry: 0 };
    console.error("telegram", method, j.description);
    return { ...none, code: j.error_code ?? 0, retry: j.parameters?.retry_after ?? 0 };
  } catch (e) {
    console.error("telegram", method, (e as Error).name);
    return none;
  }
}
export const tg = async <T = unknown>(method: string, body: Record<string, unknown> | FormData, timeout?: number) => (await tgCall<T>(method, body, timeout)).result;

let username: string | null = null;
export async function botUsername() {
  username ??= (await tg<{ username: string }>("getMe", {}))?.username ?? null;
  return username;
}

export function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return host ? `https://${host}` : "http://localhost:3000";
}
