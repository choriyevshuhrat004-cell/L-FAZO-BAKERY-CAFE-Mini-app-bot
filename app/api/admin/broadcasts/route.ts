import { after } from "next/server";
import { z } from "zod";
import { ApiError, authed, limit } from "@/lib/api";
import { runBroadcast, sendNews } from "@/lib/broadcast";
import { one, q, tx } from "@/lib/db";
import { ownPhoto } from "@/lib/storage";

export const maxDuration = 300;
const AUDIENCE = "from users where news and not blocked";

/** Panel ochiq tursa, uzilib qolgan yuborish shu yerdan davom etadi. */
export const GET = authed(async () => {
  const list = await q(`select b.id, b.text_uz, b.image, b.status, b.created_at, (b.status='sending' and (b.lease_until is null or b.lease_until<now())) idle,
      count(t.*)::int total, count(*) filter (where t.state='sent')::int sent, count(*) filter (where t.state='failed')::int failed
    from (select * from broadcasts order by created_at desc limit 20) b left join broadcast_to t on t.broadcast_id=b.id
    group by b.id, b.text_uz, b.image, b.status, b.created_at, b.lease_until order by b.created_at desc`);
  for (const b of list) if (b.idle) after(() => runBroadcast(b.id));
  return { audience: (await one<{ n: number }>(`select count(*)::int n ${AUDIENCE}`))!.n, list };
}, { admin: true });

export const POST = authed(async ({ req, user }) => {
  const body = await req.json();
  if (body.stop) {
    await q("update broadcasts set status='stopped', lease_until=null where id=$1 and status='sending'", [z.uuid().parse(body.stop)]);
    return;
  }
  const b = z.object({
    key: z.uuid(), test: z.boolean(), text_uz: z.string().trim().min(1).max(900), text_ru: z.string().trim().max(900),
    image: z.string().max(500), cat: z.string().regex(/^[\w-]*$/).max(40),
  }).parse(body);
  ownPhoto(b.image, user.id);
  if (b.test) {
    await limit(`news-test:${user.id}`, 20, 10);
    for (const lang of b.text_ru ? (["uz", "ru"] as const) : (["uz"] as const)) if (!(await sendNews(user.id, lang, b)).ok) throw new ApiError(502, "error.newsTest");
    return;
  }
  const id = await tx(async (q) => {
    await q("select pg_advisory_xact_lock(7301)"); // ikki admin bir vaqtda bossa, ikkinchisi kutadi
    const [same] = await q<{ id: string }>("select id from broadcasts where client_key=$1", [b.key]);
    if (same) return same.id;
    if ((await q("select 1 from broadcasts where status='sending'")).length) throw new ApiError(409, "error.newsBusy");
    const [n] = await q<{ id: string }>("insert into broadcasts(client_key,text_uz,text_ru,image,cat) values ($1,$2,$3,$4,$5) returning id", [b.key, b.text_uz, b.text_ru, b.image, b.cat]);
    await q(`insert into broadcast_to(broadcast_id,user_id) select $1, id ${AUDIENCE}`, [n.id]);
    return n.id;
  });
  after(() => runBroadcast(id));
  return { id };
}, { admin: true });
