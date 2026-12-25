import crypto from "node:crypto";
export function sign(user: object, token: string, age = 0) {
  const p: Record<string, string> = { user: JSON.stringify(user), auth_date: String(Math.floor(Date.now() / 1000) - age), query_id: "x" };
  const check = Object.entries(p).map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(token).digest();
  return new URLSearchParams({ ...p, hash: crypto.createHmac("sha256", secret).update(check).digest("hex") }).toString();
}
