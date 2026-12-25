import { respond } from "@/lib/api";
import { readLocal } from "@/lib/storage";
/** Faqat kompyuterda sinash uchun; Vercel’da rasmlar Blob’dan ochiladi. */
export const GET = (_: Request, { params }: { params: Promise<{ path: string[] }> }) =>
  respond(async () => new Response(new Uint8Array(await readLocal((await params).path.join("/"))), { headers: { "content-type": "image/jpeg" } }));
