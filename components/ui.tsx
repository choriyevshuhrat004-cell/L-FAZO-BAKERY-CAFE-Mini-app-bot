"use client";
import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { formatDay, formatSum, nextDays, tashkent, TIMES } from "@/lib/format";
import { pick, type TextKey } from "@/lib/i18n";
import { salePrice } from "@/lib/pricing";
import type { Product } from "@/lib/types";
import { openUrl, uploadPhoto } from "./client";
import { flyToCart, Tilt } from "./fx";
import { useRun, useStore, useT } from "./store";

const PATHS: Record<string, ReactNode> = {
  home: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />,
  menu: <path d="M6 3v7a2.5 2.5 0 005 0V3M8.500 12.500V21M17 21v-7h-2.500V8c0-3 1.500-5 2.500-5z" />,
  cart: <path d="M5 8h14l-1 12H6zM9 8V6.500a3 3 0 016 0V8" />,
  user: <path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4.500 20.500c.8-3.800 3.700-5.500 7.500-5.500s6.700 1.700 7.500 5.500" />,
  plus: <path d="M12 6v12M6 12h12" />, minus: <path d="M6 12h12" />,
  close: <path d="M6 6l12 12M18 6L6 18" />, chevron: <path d="M9 5l7 7-7 7" />,
  search: <path d="M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l4.500 4.500" />,
  pin: <path d="M12 21s7-6.200 7-11.500A7 7 0 005 9.500C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 100-5 2.500 2.500 0 000 5z" />,
  phone: <path d="M6 3h3l1.500 5-2 1.500a12 12 0 006 6l1.500-2 5 1.500v3c0 1-1 2-2 2C11 20 4 13 4 5c0-1 1-2 2-2z" />,
  camera: <path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 16.500a3.200 3.200 0 100-6.400 3.200 3.200 0 000 6.400z" />,
  sound: <path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4.200 4.200 0 010 6M18 6.500a8 8 0 010 11" />, mute: <path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5" />,
  copy: <path d="M9 9h11v11H9zM5 15H4V4h11v1" />,
};
export const Icon = ({ name }: { name: string }) => <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>;

export const useSum = () => { const { lang } = useStore(); return (n: number) => formatSum(n, lang); };

export function Photo({ src, alt = "" }: { src: string; alt?: string }) {
  // Rasmi yo‘q taomda brend belgisi turadi.
  return src ? <img src={src} alt={alt} loading="lazy" /> : <span className="no-photo" aria-hidden="true"><img src="/logo.png" alt="" /></span>;
}
export function Load({ error, reload }: { error: TextKey | null; reload: () => void }) {
  const t = useT();
  if (error) return <div className="empty" role="alert"><h2>{t(error)}</h2><button className="btn ghost" onClick={reload}>{t("common.retry")}</button></div>;
  return <div className="skeletons" role="status" aria-label={t("common.loading")}><i /><i /><i /></div>;
}
export const Empty = ({ head, text, children }: { head: string; text?: string; children?: ReactNode }) => <div className="empty"><h2>{head}</h2>{text && <p>{text}</p>}{children}</div>;

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useT(), ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; d?.close(); }; }, []);
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="sheet-body"><button type="button" className="round close" aria-label={t("common.close")} onClick={onClose}><Icon name="close" /></button>{children}</div>
    </dialog>
  );
}
export function Stepper({ value, onChange, min = 0, max = 50, label }: { value: number; onChange: (by: number) => void; min?: number; max?: number; label: string }) {
  const t = useT();
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" className="round" disabled={value <= min} aria-label={t("common.less")} onClick={() => onChange(-1)}><Icon name="minus" /></button>
      <b aria-live="polite">{value}</b>
      <button type="button" className="round" disabled={value >= max} aria-label={t("common.more")} onClick={() => onChange(1)}><Icon name="plus" /></button>
    </div>
  );
}
export function Choice<V extends string | number>({ label, value, options, onChange }: { label: string; value: V; options: { v: V; text: string; sub?: string }[]; onChange: (v: V) => void }) {
  return (
    <fieldset className="choice"><legend>{label}</legend>
      <div>{options.map((o) => <button type="button" key={o.v} aria-pressed={o.v === value} onClick={() => onChange(o.v)}>{o.text}{o.sub && <small>{o.sub}</small>}</button>)}</div>
    </fieldset>
  );
}
export function Field({ label, hint, area, ...p }: { label: string; hint?: string; area?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  return <label className="field"><span>{label}</span>{area ? <textarea rows={2} {...(p as object)} /> : <input {...p} />}{hint && <small>{hint}</small>}</label>;
}
/** Kun va vaqt ro‘yxatdan tanlanadi: telefonning o‘z oynasi boshqa tilda chiqishi mumkin. */
export function WhenField({ value, onChange, from = 0, days }: { value: string; onChange: (v: string) => void; from?: number; days: number }) {
  const { t, lang } = useStore();
  const [day, time] = value.split(" "), now = tashkent(Date.now() + 30 * 6e4);
  const free = (d: string) => TIMES.filter((x) => `${d} ${x}` >= now);
  const list = nextDays(from, days).filter((d) => free(d).length);
  const set = (d: string, x: string) => onChange(`${d} ${free(d).includes(x) ? x : free(d)[0]}`);
  return (
    <div className="two when">
      <label className="field"><span>{t("order.day")}</span><select value={day} onChange={(e) => set(e.target.value, time)}>{list.map((d) => <option key={d} value={d}>{formatDay(d, lang)}</option>)}</select></label>
      <label className="field"><span>{t("order.time")}</span><select value={time} onChange={(e) => set(day, e.target.value)}>{free(day).map((x) => <option key={x}>{x}</option>)}</select></label>
    </div>
  );
}
/** Boshlang‘ich qiymat: imkoni bor birinchi kun, tushlik vaqti. */
export function firstWhen(from: number, prefer = "12:00") {
  const soon = tashkent(Date.now() + 90 * 6e4);
  for (const d of nextDays(from, 3)) { if (`${d} ${prefer}` >= soon) return `${d} ${prefer}`; const x = TIMES.find((y) => `${d} ${y}` >= soon); if (x) return `${d} ${x}`; }
  return `${nextDays(from + 1, 1)[0]} ${prefer}`;
}
export function PhotoButton({ label, onDone, className = "btn ghost wide" }: { label: string; onDone: (url: string) => void; className?: string }) {
  const { t } = useStore(), { busy, run } = useRun();
  return (
    <label className={`${className} file`} aria-disabled={busy}><Icon name="camera" />{busy ? t("common.loading") : label}
      <input type="file" accept="image/*" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) run(async () => onDone(await uploadPhoto(f))); }} />
    </label>
  );
}
/** Oddiy brauzerda menyu ko‘rinadi, buyurtma esa faqat Telegram ichida beriladi. */
export function GuestNote() {
  const { t, menu } = useStore();
  return <div className="panel guest"><h2>{t("guest.title")}</h2><p>{t("guest.text")}</p>{menu?.bot && <button className="btn wide" onClick={() => openUrl(`https://t.me/${menu.bot}`)}>{t("guest.open")}</button>}</div>;
}

export function ProductCard({ p, onOpen }: { p: Product; onOpen: (p: Product) => void }) {
  const { lang, t, cart } = useStore(), sum = useSum();
  const low = Math.min(...p.variants.map((v) => v.price)), many = p.variants.some((v) => v.price !== low);
  const price = sum(salePrice(low, p.sale)), n = cart.filter((c) => c.id === p.id).reduce((s, c) => s + c.qty, 0);
  return (
    <button className="card" disabled={!p.available} onClick={() => onOpen(p)}>
      <span className="frame"><Photo src={p.image} />{p.sale > 0 && <em>−{p.sale}%</em>}{n > 0 && <i>{n}</i>}
        <span className="pill">{p.available ? (many ? t("common.from", { sum: price }) : price) : t("menu.off")}</span></span>
      <b>{pick(p, lang, "name")}</b>
    </button>
  );
}
export function ProductSheet({ p, onClose }: { p: Product; onClose: () => void }) {
  const { lang, t, add, toast } = useStore(), sum = useSum();
  const [variant, setVariant] = useState(0), [qty, setQty] = useState(1);
  const name = pick(p, lang, "name"), desc = pick(p, lang, "desc"), v = p.variants[variant], price = salePrice(v.price, p.sale);
  return (
    <Sheet title={name} onClose={onClose}>
      {p.image && <Tilt className="sheet-photo"><Photo src={p.image} alt={name} /><span className="shine" /></Tilt>}
      <h2>{name}</h2>
      {desc && <p className="muted">{desc}</p>}
      {p.variants.length > 1 && <Choice label={t("menu.choose")} value={variant} onChange={setVariant} options={p.variants.map((x, i) => ({ v: i, text: pick(x, lang), sub: sum(salePrice(x.price, p.sale)) }))} />}
      <div className="buy"><Stepper label={name} value={qty} min={1} onChange={(by) => setQty((q) => q + by)} />
        <span className="buy-sum">{p.sale > 0 && <s>{sum(v.price * qty)}</s>}<strong>{sum(price * qty)}</strong></span></div>
      <button className="btn wide" onClick={(e) => { flyToCart(e.currentTarget.closest("dialog")?.querySelector(".sheet-photo img")); add(p.id, variant, qty); toast(t("menu.added")); onClose(); }}>{t("menu.add")}</button>
    </Sheet>
  );
}
