import { authed, limit } from "@/lib/api";
import { savePhoto } from "@/lib/storage";
export const PUT = authed(async ({ req, user }) => {
  await limit(`upload:${user.id}`, user.is_admin ? 300 : 20, 60);
  return { url: await savePhoto(user.id, Buffer.from(await req.arrayBuffer())) };
});
