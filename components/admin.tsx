"use client";
import { useEffect, useState } from "react";
import { formatDay, formatStamp, formatSum } from "@/lib/format";
import type { Settings } from "@/lib/settings";
import { statusLabel } from "@/lib/status";
import type { Category, Order, Product, Promo, Req } from "@/lib/types";
import { api, ask, openUrl } from "./client";
import { useApi, useRun, useStore, useT } from "./store";
import { Field, Icon, Load, Photo, PhotoButton, Sheet } from "./ui";

const num = (s: string) => (s.replace(/\D/g, "") ? Number(s.replace(/\D/g, "")) : null);
const show = (n: number | null) => (n === null ? "" : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " "));
function Money({ label, value, onChange, hint }: { label: string; value: number | null; onChange: (n: number | null) => void; hint?: string }) {
  return <Field label={label} hint={hint} inputMode="numeric" value={show(value)} onChange={(e) => onChange(num(e.target.value))} />;
}
const Check = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => <label className="switch"><span>{label}</span><input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} /></label>;
/** Yozadi, keyin ro‘yxatni yangilaydi (xato bo‘lsa ham: boshqa admin o‘zgartirgan bo‘lishi mumkin). */
function useSave(section: string, after: () => unknown) {
  const { run, busy } = useRun(), { t, toast, reload } = useStore();
  const save = (body: object, to = section) => run(async () => { try { await api(`admin/${to}`, "POST", body); toast(t("common.saved")); return true; } finally { after(); reload(); } });
  return { save, busy };
}
function useAuto(reload: () => void) { useEffect(() => { const i = setInterval(() => { if (!document.hidden) reload(); }, 20000); return () => clearInterval(i); }, [reload]); }
const Old = ({ old, set }: { old: boolean; set: (v: boolean) => void }) => { const t = useT(); return <div className="seg">{[false, true].map((v) => <button key={String(v)} aria-pressed={old === v} onClick={() => set(v)}>{t(v ? "adm.archive" : "adm.active")}</button>)}</div>; };

export function Orders() {
  const t = useT(), [old, setOld] = useState(false);
  const { data, error, reload } = useApi<{ orders: Order[]; today: { orders: number; revenue: number; waiting: number } }>(`admin/orders${old ? "?old=1" : ""}`);
  useAuto(reload);
  return <>
    {data && <dl className="stats"><div><dt>{t("adm.today")}</dt><dd>{t("adm.todayOrders", { n: data.today.orders })}</dd></div><div><dt>{t("adm.revenue")}</dt><dd>{formatSum(data.today.revenue)}</dd></div><div><dt>{t("adm.waiting")}</dt><dd>{data.today.waiting}</dd></div></dl>}
    <Old old={old} set={setOld} />
    {!data ? <Load error={error} reload={reload} /> : data.orders.length ? data.orders.map((o) => <OrderCard key={o.id} o={o} reload={reload} />) : <p className="muted">{t("adm.none")}</p>}
  </>;
}
function OrderCard({ o, reload }: { o: Order; reload: () => void }) {
  const t = useT(), { save, busy } = useSave("orders", reload), ask4fee = o.status === "new" && o.kind === "delivery" && o.delivery_fee === null;
  const [fee, setFee] = useState<number | null>(null);
  const next = { new: ["accepted", "adm.accept"], accepted: ["ready", o.kind === "delivery" ? "adm.toWay" : "adm.toReady"], ready: ["done", "adm.toDone"] } as const;
  const step = o.status in next ? next[o.status as keyof typeof next] : null;
  return (
    <article className={`panel ticket ${o.status}`}>
      <header><b>№{o.number}</b><span>{t(statusLabel(o))}</span><small>{formatStamp(o.created_at)}</small></header>
      <ul>{o.items.map((i, k) => <li key={k}><b>{i.qty} ×</b> {i.name_uz}{i.v_uz && `, ${i.v_uz.toLowerCase()}`}</li>)}</ul>
      {o.comment && <p className="warn">{o.comment}</p>}
      <p><b>{t(`order.${o.kind}`)}</b>, {o.wanted_at ? formatDay(o.wanted_at) : t("order.asap").toLowerCase()}{o.address && <><br />{o.address}</>}</p>
      {o.lat !== null && <button className="link" onClick={() => openUrl(`https://maps.google.com/?q=${o.lat},${o.lng}`)}><Icon name="pin" />{t("adm.map")}</button>}
      <p>{o.name}, <a href={`tel:${o.phone}`}>{o.phone}</a></p>
      <p className="ticket-sum"><strong>{formatSum(o.total)}</strong>{t(`order.${o.pay}`)}{o.pay === "card" && `, ${t(`paid.${o.paid}`).toLowerCase()}`}</p>
      {o.receipt && <button className="link" onClick={() => openUrl(o.receipt)}>{t("adm.receipt")}</button>}
      {o.paid === "review" && <div className="two"><button className="btn" disabled={busy} onClick={() => save({ id: o.id, to: "yes" }, "receipt")}>{t("adm.paidYes")}</button><button className="btn ghost" disabled={busy} onClick={() => save({ id: o.id, to: "rejected" }, "receipt")}>{t("adm.paidNo")}</button></div>}
      {ask4fee && <Money label={t("adm.setFee")} value={fee} onChange={setFee} />}
      {step && <div className="two"><button className="btn" disabled={busy || (ask4fee && fee === null)} onClick={() => save({ id: o.id, to: step[0], ...(ask4fee ? { fee } : {}) })}>{t(step[1])}</button><button className="btn ghost" disabled={busy} onClick={async () => { if (await ask(t("adm.rejectAsk"))) save({ id: o.id, to: "cancelled" }); }}>{t("adm.reject")}</button></div>}
    </article>
  );
}

export function Requests() {
  const t = useT(), [old, setOld] = useState(false), { data, error, reload } = useApi<Req[]>(`admin/requests${old ? "?old=1" : ""}`);
  useAuto(reload);
  return <><Old old={old} set={setOld} />{!data ? <Load error={error} reload={reload} /> : data.length ? data.map((r) => <ReqCard key={r.id} r={r} reload={reload} />) : <p className="muted">{t("adm.none")}</p>}</>;
}
function ReqCard({ r, reload }: { r: Req; reload: () => void }) {
  const t = useT(), { save, busy } = useSave("requests", reload), [price, setPrice] = useState<number | null>(null), [reply, setReply] = useState("");
  return (
    <article className={`panel ticket ${r.status}`}>
      <header><b>{t(`${r.kind}.title`)} №{r.number}</b><span>{t(`req.${r.status}`)}</span></header>
      <p><b>{formatDay(r.data.at)}</b></p>
      <p>{r.kind === "cake" ? `${t(`cake.${r.data.cake}`)}, ${t("cake.kg", { n: r.data.kg })}` : t("table.people", { n: r.data.guests })}</p>
      {r.kind === "cake" && r.data.text && <p>{t("cake.text")}: <b>{r.data.text}</b></p>}
      {r.data.comment && <p className="warn">{r.data.comment}</p>}
      {r.kind === "cake" && r.data.photo && <button className="link" onClick={() => openUrl(r.kind === "cake" ? r.data.photo : "")}><Icon name="camera" />{t("adm.photo")}</button>}
      <p>{r.name}, <a href={`tel:${r.phone}`}>{r.phone}</a></p>
      {r.price !== null && <p>{t("req.price", { sum: formatSum(r.price) })}</p>}
      {r.status === "new" && <>{r.kind === "cake" && <Money label={t("adm.price")} value={price} onChange={setPrice} />}<Field label={`${t("adm.reply")} (${t("common.optional")})`} value={reply} maxLength={400} onChange={(e) => setReply(e.target.value)} /></>}
      {(r.status === "new" || r.status === "accepted") && <div className="two">
        <button className="btn" disabled={busy || (r.kind === "cake" && r.status === "new" && !price)} onClick={() => save({ id: r.id, to: r.status === "new" ? "accepted" : "done", price, reply })}>{t(r.status === "new" ? "adm.accept" : "adm.toDone")}</button>
        <button className="btn ghost" disabled={busy} onClick={async () => { if (await ask(t("adm.rejectAsk"))) save({ id: r.id, to: "cancelled", reply }); }}>{t("adm.reject")}</button></div>}
    </article>
  );
}

type Draft = Omit<Product, "id" | "cat"> & { id: number | null };
export function MenuAdmin() {
  const t = useT(), { data, error, reload } = useApi<{ categories: Category[]; products: Product[] }>("admin/menu");
  const { save, busy } = useSave("products", reload), [p, setP] = useState<Draft | null>(null), [c, setC] = useState<(Omit<Category, "id" | "slug" | "sort"> & { id: number | null }) | null>(null);
  if (!data) return <Load error={error} reload={reload} />;
  const set = (x: Partial<Draft>) => setP((v) => v && { ...v, ...x });
  return <>
    <div className="two"><button className="btn" onClick={() => setP({ id: null, category_id: data.categories[0]?.id, name_uz: "", name_ru: "", desc_uz: "", desc_ru: "", image: "", variants: [{ uz: "", ru: "", price: 0 }], sale: 0, hit: false, available: true })}>{t("adm.addProduct")}</button>
      <button className="btn ghost" onClick={() => setC({ id: null, name_uz: "", name_ru: "", active: true })}>{t("adm.addCategory")}</button></div>
    {data.categories.map((k) => <section key={k.id}>
      <button className="cat-row" onClick={() => setC(k)}><h2>{k.name_uz}</h2><Icon name="chevron" /></button>
      <ul className="lines">{data.products.filter((x) => x.category_id === k.id).map((x) => <li key={x.id} className={x.available ? "" : "off"}>
        <button className="line-btn" onClick={() => setP(x)}><span className="thumb"><Photo src={x.image} /></span><span><b>{x.name_uz}</b><small>{x.variants.map((v) => show(v.price)).join(" / ")}</small></span></button>
        <input type="checkbox" role="switch" aria-label={`${x.name_uz}: ${t("adm.available")}`} checked={x.available} disabled={busy} onChange={(e) => save({ id: x.id, available: e.target.checked }, "available")} /></li>)}</ul></section>)}
    {p && <Sheet title={t(p.id ? "adm.editProduct" : "adm.addProduct")} onClose={() => setP(null)}>
      <form className="stack" onSubmit={async (e) => { e.preventDefault(); if (await save(p)) setP(null); }}>
        <h2>{t(p.id ? "adm.editProduct" : "adm.addProduct")}</h2>
        {p.image && <div className="sheet-photo"><Photo src={p.image} /></div>}
        <PhotoButton label={t("adm.changePhoto")} onDone={(image) => set({ image })} />
        <Field label={t("adm.nameUz")} required maxLength={120} value={p.name_uz} onChange={(e) => set({ name_uz: e.target.value })} /><Field label={t("adm.nameRu")} required maxLength={120} value={p.name_ru} onChange={(e) => set({ name_ru: e.target.value })} />
        <label className="field"><span>{t("adm.category")}</span><select value={p.category_id} onChange={(e) => set({ category_id: Number(e.target.value) })}>{data.categories.map((k) => <option key={k.id} value={k.id}>{k.name_uz}</option>)}</select></label>
        <fieldset className="variants"><legend>{t("adm.variants")}</legend>{p.variants.map((v, i) => { const upd = (x: Partial<typeof v>) => set({ variants: p.variants.map((y, j) => (j === i ? { ...y, ...x } : y)) }); return <div key={i}>
          {p.variants.length > 1 && <><Field required label={t("adm.variantUz")} value={v.uz} maxLength={60} onChange={(e) => upd({ uz: e.target.value })} /><Field required label={t("adm.variantRu")} value={v.ru} maxLength={60} onChange={(e) => upd({ ru: e.target.value })} /></>}
          <Field required label={t("adm.price")} inputMode="numeric" value={v.price ? show(v.price) : ""} onChange={(e) => upd({ price: num(e.target.value) ?? 0 })} />
          {p.variants.length > 1 && <button type="button" className="link danger" onClick={() => set({ variants: p.variants.filter((_, j) => j !== i) })}>{t("adm.delete")}</button>}</div>; })}
          {p.variants.length < 12 && <button type="button" className="link" onClick={() => set({ variants: [...p.variants, { uz: "", ru: "", price: 0 }] })}><Icon name="plus" />{t("adm.addVariant")}</button>}</fieldset>
        <Field area label={t("adm.descUz")} maxLength={400} value={p.desc_uz} onChange={(e) => set({ desc_uz: e.target.value })} /><Field area label={t("adm.descRu")} maxLength={400} value={p.desc_ru} onChange={(e) => set({ desc_ru: e.target.value })} />
        <Field label={t("adm.sale")} inputMode="numeric" value={p.sale || ""} onChange={(e) => set({ sale: Math.min(90, num(e.target.value) ?? 0) })} />
        <Check label={t("adm.hit")} checked={p.hit} onChange={(hit) => set({ hit })} /><Check label={t("adm.available")} checked={p.available} onChange={(available) => set({ available })} />
        <button className="btn wide" disabled={busy}>{t("common.save")}</button>
        {p.id && <button type="button" className="link danger" disabled={busy} onClick={async () => { if (await ask(t("adm.deleteAsk")) && (await save({ ...p, deleted: true }))) setP(null); }}>{t("adm.delete")}</button>}
      </form></Sheet>}
    {c && <Sheet title={t(c.id ? "adm.editCategory" : "adm.addCategory")} onClose={() => setC(null)}><form className="stack" onSubmit={async (e) => { e.preventDefault(); if (await save(c, "categories")) setC(null); }}>
      <h2>{t(c.id ? "adm.editCategory" : "adm.addCategory")}</h2>
      <Field label={t("adm.nameUz")} required maxLength={120} value={c.name_uz} onChange={(e) => setC({ ...c, name_uz: e.target.value })} /><Field label={t("adm.nameRu")} required maxLength={120} value={c.name_ru} onChange={(e) => setC({ ...c, name_ru: e.target.value })} />
      <Check label={t("adm.visible")} checked={c.active} onChange={(active) => setC({ ...c, active })} /><button className="btn wide" disabled={busy}>{t("common.save")}</button></form></Sheet>}
  </>;
}

export function Promos() {
  const { t, menu } = useStore(), { data, error, reload } = useApi<Promo[]>("admin/promos"), { save, busy } = useSave("promos", reload);
  const [p, setP] = useState<(Omit<Promo, "id"> & { id: number | null }) | null>(null);
  if (!data) return <Load error={error} reload={reload} />;
  const text = (k: "title_uz" | "title_ru" | "text_uz" | "text_ru", label: string, area = false) => <Field area={area} required={!area} label={label} maxLength={area ? 400 : 120} value={p![k]} onChange={(e) => setP({ ...p!, [k]: e.target.value })} />;
  return <>
    <button className="btn wide" onClick={() => setP({ id: null, title_uz: "", title_ru: "", text_uz: "", text_ru: "", image: "", cat: "", active: true })}>{t("adm.addPromo")}</button>
    <ul className="lines">{data.map((x) => <li key={x.id} className={x.active ? "" : "off"}><button className="line-btn" onClick={() => setP(x)}><span className="thumb"><Photo src={x.image} /></span><span><b>{x.title_uz}</b><small>{x.text_uz}</small></span></button></li>)}</ul>
    {p && <Sheet title={t("adm.promos")} onClose={() => setP(null)}><form className="stack" onSubmit={async (e) => { e.preventDefault(); if (await save(p)) setP(null); }}>
      <h2>{t("adm.promos")}</h2>{p.image && <div className="sheet-photo"><Photo src={p.image} /></div>}<PhotoButton label={t("adm.changePhoto")} onDone={(image) => setP((v) => v && { ...v, image })} />
      {text("title_uz", t("adm.titleUz"))}{text("title_ru", t("adm.titleRu"))}{text("text_uz", t("adm.textUz"), true)}{text("text_ru", t("adm.textRu"), true)}
      <label className="field"><span>{t("adm.promoCat")}</span><select value={p.cat} onChange={(e) => setP({ ...p, cat: e.target.value })}><option value="">{t("adm.noCat")}</option>{menu!.categories.map((k) => <option key={k.id} value={k.slug}>{k.name_uz}</option>)}</select></label>
      <Check label={t("adm.visible")} checked={p.active} onChange={(active) => setP({ ...p, active })} /><button className="btn wide" disabled={busy}>{t("common.save")}</button>
      {p.id && <button type="button" className="link danger" disabled={busy} onClick={async () => { if (await ask(t("adm.deleteAsk")) && (await save({ ...p, deleted: true }))) setP(null); }}>{t("adm.delete")}</button>}</form></Sheet>}
  </>;
}

type Sent = { id: string; text_uz: string; image: string; status: "sending" | "done" | "stopped"; created_at: string; total: number; sent: number; failed: number };
const emptyNews = () => ({ key: crypto.randomUUID(), text_uz: "", text_ru: "", image: "", cat: "" });
export function Broadcasts() {
  const { t, menu, toast } = useStore(), { run, busy } = useRun(), { data, error, reload } = useApi<{ audience: number; list: Sent[] }>("admin/broadcasts");
  const [m, setM] = useState(emptyNews), set = (x: Partial<typeof m>) => setM((v) => ({ ...v, ...x }));
  const active = !!data?.list.some((b) => b.status === "sending");
  useEffect(() => { if (!active) return; const i = setInterval(reload, 3000); return () => clearInterval(i); }, [active, reload]);
  if (!data) return <Load error={error} reload={reload} />;
  const post = (body: object) => run(async () => { try { await api("admin/broadcasts", "POST", body); return true; } finally { reload(); } });
  const send = async () => { if ((await ask(t("adm.news.ask", { n: data.audience }))) && (await post({ ...m, test: false }))) { setM(emptyNews()); toast(t("adm.news.started")); } };
  return <>
    <form className="stack" onSubmit={(e) => { e.preventDefault(); send(); }}>
      {m.image && <div className="sheet-photo"><Photo src={m.image} /></div>}
      <PhotoButton label={t("adm.changePhoto")} onDone={(image) => set({ image })} />
      {m.image && <button type="button" className="link danger" onClick={() => set({ image: "" })}>{t("adm.news.noPhoto")}</button>}
      <Field area required label={t("adm.news.text")} maxLength={900} value={m.text_uz} onChange={(e) => set({ text_uz: e.target.value })} />
      <Field area label={t("adm.news.textRu")} hint={t("adm.news.ruHint")} maxLength={900} value={m.text_ru} onChange={(e) => set({ text_ru: e.target.value })} />
      <label className="field"><span>{t("adm.news.cat")}</span><select value={m.cat} onChange={(e) => set({ cat: e.target.value })}><option value="">{t("adm.news.allMenu")}</option>{menu!.categories.map((k) => <option key={k.id} value={k.slug}>{k.name_uz}</option>)}</select></label>
      <button type="button" className="btn ghost wide" disabled={busy || !m.text_uz.trim()} onClick={async () => { if (await post({ ...m, test: true })) toast(t("adm.news.tested")); }}>{t("adm.news.test")}</button>
      <button className="btn wide" disabled={busy || active || !m.text_uz.trim() || !data.audience}>{t("adm.news.send")}</button>
      <p className="muted"><b>{t("adm.news.audience", { n: data.audience })}.</b> {t("adm.news.hint")}</p>
    </form>
    {data.list.length > 0 && <section><h2>{t("adm.news.past")}</h2>{data.list.map((b) => <article key={b.id} className="panel ticket">
      <header><b>{t(`adm.news.${b.status}`)}</b><small>{formatStamp(b.created_at)}</small></header>
      <p className="clip">{b.text_uz}</p>
      <progress max={b.total || 1} value={b.sent + b.failed} aria-label={t("adm.news.count", { sent: b.sent, total: b.total })} hidden={b.status !== "sending"} />
      <p className="muted">{t("adm.news.count", { sent: b.sent, total: b.total })}{b.failed > 0 && `, ${t("adm.news.failed", { n: b.failed })}`}</p>
      {b.status === "sending" && <button className="link danger" disabled={busy} onClick={async () => { if (await ask(t("adm.news.stopAsk"))) post({ stop: b.id }); }}>{t("adm.news.stop")}</button>}
    </article>)}</section>}
  </>;
}

type Client = { id: string; first_name: string; last_name: string; username: string | null; phone: string; points: number; is_admin: boolean; orders: number; spent: number };
export function Clients() {
  const { t, me } = useStore(), { data, error, reload } = useApi<Client[]>("admin/clients"), { save, busy } = useSave("admins", reload);
  if (!data) return <Load error={error} reload={reload} />;
  return <ul className="history">{data.map((u) => {
    const name = `${u.first_name} ${u.last_name}`.trim() || u.id;
    return <li key={u.id}><div><span><b>{name}</b><small>{[u.username && `@${u.username}`, u.phone].filter(Boolean).join(", ")}</small></span><span><b>{formatSum(u.spent)}</b><small>{t("adm.clientRow", { orders: u.orders, points: u.points })}</small></span></div>
      <label className="switch"><span>{t("adm.makeAdmin")}</span><input type="checkbox" role="switch" checked={u.is_admin} disabled={busy || String(me!.id) === u.id} onChange={async () => { if (await ask(t(u.is_admin ? "adm.dropAdminAsk" : "adm.makeAdminAsk", { name }))) save({ id: u.id, admin: !u.is_admin }); }} /></label></li>;
  })}</ul>;
}

export function SettingsForm() {
  const t = useT(), { data: s, setData, error, reload } = useApi<Settings>("admin/settings"), { save, busy } = useSave("settings", () => {});
  if (!s) return <Load error={error} reload={reload} />;
  const set = (x: Partial<Settings>) => setData({ ...s, ...x });
  const small = (k: "cashback" | "maxPoints" | "cakeDays", label: string, max: number) => <Field label={label} inputMode="numeric" value={s[k]} onChange={(e) => set({ [k]: Math.min(max, num(e.target.value) ?? 0) })} />;
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); save(s); }}>
      <Check label={t("set.open")} checked={s.open} onChange={(open) => set({ open })} />
      <Field label={t("set.phone")} value={s.phone} maxLength={30} onChange={(e) => set({ phone: e.target.value })} /><Field label={t("set.instagram")} value={s.instagram} maxLength={50} onChange={(e) => set({ instagram: e.target.value.replace(/^@/, "") })} />
      <Field label={t("set.addressUz")} value={s.addressUz} maxLength={200} onChange={(e) => set({ addressUz: e.target.value })} /><Field label={t("set.addressRu")} value={s.addressRu} maxLength={200} onChange={(e) => set({ addressRu: e.target.value })} />
      <Field label={t("set.map")} type="url" placeholder="https://" value={s.mapUrl} maxLength={500} onChange={(e) => set({ mapUrl: e.target.value })} />
      <Money label={t("set.fee")} hint={t("set.feeHint")} value={s.deliveryFee} onChange={(deliveryFee) => set({ deliveryFee })} /><Money label={`${t("set.free")} (${t("common.optional")})`} value={s.freeFrom} onChange={(freeFrom) => set({ freeFrom })} /><Money label={t("set.min")} value={s.minOrder} onChange={(n) => set({ minOrder: n ?? 0 })} />
      <Field label={t("set.card")} hint={t("set.cardHint")} inputMode="numeric" value={s.cardNumber} maxLength={24} onChange={(e) => set({ cardNumber: e.target.value.replace(/[^\d ]/g, "") })} /><Field label={t("set.cardOwner")} value={s.cardOwner} maxLength={60} onChange={(e) => set({ cardOwner: e.target.value })} />
      {small("cashback", t("set.cashback"), 50)}{small("maxPoints", t("set.maxPoints"), 100)}{small("cakeDays", t("set.cakeDays"), 30)}
      <Check label={t("set.coffee")} checked={s.coffeeDeal} onChange={(coffeeDeal) => set({ coffeeDeal })} />
      <Check label={t("set.effects")} checked={s.effects} onChange={(effects) => set({ effects })} />
      <Check label={t("set.newYear")} checked={s.newYear} onChange={(newYear) => set({ newYear })} />
      <Check label={t("set.winter")} checked={s.winter} onChange={(winter) => set({ winter })} />
      <Check label={t("set.voice")} checked={s.voice} onChange={(voice) => set({ voice })} />
      <Check label={t("set.voiceApp")} checked={s.voiceApp} onChange={(voiceApp) => set({ voiceApp })} />
      <button className="btn wide" disabled={busy}>{t("common.save")}</button>
    </form>
  );
}
