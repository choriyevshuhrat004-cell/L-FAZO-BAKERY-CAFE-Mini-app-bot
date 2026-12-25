"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { pick } from "@/lib/i18n";
import { quote, salePrice } from "@/lib/pricing";
import type { Order } from "@/lib/types";
import { api, ClientError } from "@/components/client";
import { useRun, useStore } from "@/components/store";
import { Choice, Empty, Field, firstWhen, GuestNote, Icon, Photo, Stepper, useSum, WhenField } from "@/components/ui";

export default function Cart() {
  const { t, lang, menu, me, cart, add, setCart, toast, reload } = useStore(), m = menu!, s = m.settings, sum = useSum(), router = useRouter(), { busy, run } = useRun();
  const [kind, setKind] = useState<"delivery" | "pickup">("delivery"), [pay, setPay] = useState<"cash" | "card">("cash");
  const [f, setF] = useState({ name: me?.first_name ?? "", phone: me?.phone ?? "", address: me?.address ?? "", comment: "" });
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null), [when, setWhen] = useState(""), [usePoints, setUsePoints] = useState(false);
  const key = useRef(""), set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const rows = cart.flatMap((c) => { const p = m.products.find((x) => x.id === c.id), v = p?.variants[c.variant]; return p?.available && v ? [{ ...c, p, v, price: salePrice(v.price, p.sale), cat: p.cat }] : []; });
  useEffect(() => { if (rows.length < cart.length) { setCart(rows.map(({ id, variant, qty }) => ({ id, variant, qty }))); toast(t("cart.changed"), true); } });
  if (!rows.length) return <Empty head={t("cart.empty")} text={t("cart.emptyText")}><Link className="btn" href="/menu">{t("cart.toMenu")}</Link></Empty>;

  const c = quote(rows, s, { kind, points: usePoints ? me?.points ?? 0 : 0 }), max = quote(rows, s, { kind, points: me?.points ?? 0 }).points;
  const address = lang === "ru" && s.addressRu ? s.addressRu : s.addressUz;
  const locate = () => run(() => new Promise<void>((res, rej) => {
    if (!navigator.geolocation) return rej(new ClientError("error.location"));
    navigator.geolocation.getCurrentPosition((p) => { setGeo({ lat: p.coords.latitude, lng: p.coords.longitude }); res(); }, () => rej(new ClientError("error.location")), { timeout: 10000, enableHighAccuracy: true });
  }));
  const send = () => run(async () => {
    key.current ||= crypto.randomUUID(); // qayta bosilsa ham bitta buyurtma
    try {
      const o = await api<Order>("orders", "POST", { key: key.current, items: rows.map(({ id, variant, qty }) => ({ id, variant, qty })), kind, ...f, ...(geo ?? {}), at: when, pay, usePoints, total: c.total });
      setCart([]); toast(t("order.sent")); reload(); router.replace(`/orders/${o.id}`);
    } catch (e) {
      if (e instanceof ClientError && ["error.changed", "error.points", "error.closed"].includes(e.key)) await reload();
      if (!(e instanceof ClientError && e.key === "error.network")) key.current = "";
      throw e;
    }
  });
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <h1>{t("cart.title")}</h1>
      <ul className="lines">{rows.map((r) => (
        <li key={`${r.id}:${r.variant}`}><span className="thumb"><Photo src={r.p.image} /></span>
          <div><b>{pick(r.p, lang, "name")}</b>{pick(r.v, lang) && <small>{pick(r.v, lang)}</small>}<strong>{sum(r.price * r.qty)}</strong></div>
          <Stepper label={pick(r.p, lang, "name")} value={r.qty} onChange={(by) => add(r.id, r.variant, by)} /></li>
      ))}</ul>
      {!me ? <GuestNote /> : <>
        <Choice label={t("order.how")} value={kind} onChange={setKind} options={[{ v: "delivery", text: t("order.delivery") }, { v: "pickup", text: t("order.pickup") }]} />
        {kind === "delivery" ? <>
          <Field area label={t("order.address")} placeholder={t("order.addressHint")} value={f.address} onChange={set("address")} maxLength={300} autoComplete="street-address" />
          <button type="button" className="link" disabled={busy} onClick={locate}><Icon name="pin" />{t(geo ? "order.located" : "order.locate")}</button>
        </> : address && <p className="note"><b>{t("order.pickupAt")}</b>{address}</p>}
        <Choice label={t("order.when")} value={when ? "later" : "asap"} onChange={(v) => setWhen(v === "later" ? firstWhen(0) : "")} options={[{ v: "asap", text: t("order.asap") }, { v: "later", text: t("order.later") }]} />
        {when && <WhenField value={when} onChange={setWhen} days={14} />}
        <div className="two"><Field label={t("order.name")} value={f.name} onChange={set("name")} maxLength={60} autoComplete="given-name" />
          <Field label={t("order.phone")} type="tel" inputMode="tel" placeholder="90 123 45 67" value={f.phone} onChange={set("phone")} maxLength={30} autoComplete="tel" /></div>
        <Field area label={t("order.comment")} placeholder={t("order.commentHint")} value={f.comment} onChange={set("comment")} maxLength={500} />
        {s.cardNumber && <Choice label={t("order.pay")} value={pay} onChange={setPay} options={[{ v: "cash", text: t("order.cash") }, { v: "card", text: t("order.card") }]} />}
        {max > 0 && <label className="switch"><span>{t("order.points", { n: max })}</span><input type="checkbox" role="switch" checked={usePoints} onChange={(e) => setUsePoints(e.target.checked)} /></label>}
        <dl className="totals">
          <div><dt>{t("order.subtotal")}</dt><dd>{sum(c.subtotal)}</dd></div>
          {c.discount > 0 && <div><dt>{t("order.discount")}</dt><dd>−{sum(c.discount)}</dd></div>}
          {c.points > 0 && <div><dt>{t("order.pointsUsed")}</dt><dd>−{sum(c.points)}</dd></div>}
          {kind === "delivery" && <div><dt>{t("order.fee")}</dt><dd>{c.fee === null ? t("order.feeAsk") : c.fee === 0 ? t("order.free") : sum(c.fee)}</dd></div>}
          <div className="sum"><dt>{t("order.total")}</dt><dd>{sum(c.total)}</dd></div>
        </dl>
        {c.earned > 0 && <p className="muted">{t("order.earn", { n: c.earned })}</p>}
        {c.belowMin && <p className="warn">{t("order.min", { sum: sum(s.minOrder) })}</p>}
        {!s.open && <p className="warn">{t("home.closed")}</p>}
        <button className="btn wide" disabled={busy || c.belowMin || !s.open}>{busy ? t("common.loading") : t("order.send")}</button>
      </>}
    </form>
  );
}
