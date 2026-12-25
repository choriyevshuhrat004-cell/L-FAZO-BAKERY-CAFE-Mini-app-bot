import fs from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import { ApiError } from "./api";

const dir = path.join(process.cwd(), ".uploads");
const mode = () => (process.env.BLOB_READ_WRITE_TOKEN ? "blob" : process.env.VERCEL ? "none" : "local");
/** Rasm telefonda JPEG qilib kichraytiriladi, shuning uchun Vercel’ning 4.5 MB chegarasiga sig‘adi. */
export async function savePhoto(userId: number, buf: Buffer) {
  if (buf.length > 4e6 || buf.length < 100 || buf.readUInt16BE(0) !== 0xffd8) throw new ApiError(400, "error.file");
  const name = `u/${userId}/${crypto.randomUUID()}.jpg`;
  if (mode() === "none") throw new ApiError(503, "error.storage");
  if (mode() === "blob") return (await put(name, buf, { access: "public", contentType: "image/jpeg", addRandomSuffix: true })).url;
  await fs.mkdir(path.dirname(path.join(dir, name)), { recursive: true });
  await fs.writeFile(path.join(dir, name), buf);
  return `/api/files/${name}`;
}
export async function readLocal(rel: string) {
  const p = path.resolve(dir, rel);
  if (mode() !== "local" || !p.startsWith(dir + path.sep)) throw new ApiError(404, "error.notFound");
  return fs.readFile(p).catch(() => { throw new ApiError(404, "error.notFound"); });
}
/** Mijoz faqat o‘zi yuklagan rasmni biriktira oladi. */
export function ownPhoto(url: string, userId: number) {
  if (!url) return;
  const ok = mode() === "blob"
    ? URL.canParse(url) && new URL(url).protocol === "https:" && new URL(url).hostname.endsWith(".public.blob.vercel-storage.com") && new URL(url).pathname.startsWith(`/u/${userId}/`)
    : new RegExp(`^/api/files/u/${userId}/[\\w-]+\\.jpg$`).test(url);
  if (!ok) throw new ApiError(400, "error.invalid");
}
