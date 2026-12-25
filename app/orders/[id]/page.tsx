"use client";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { formatDay, formatStamp } from "@/lib/format";
import { pick, type TextKey } from "@/lib/i18n";
import { statusLabel } from "@/lib/status";
import type { Order } from "@/lib/types";
import { api, ask } from "@/components/client";
import { useApi, useRun, useStore } from "@/components/store";
import { GuestNote, Icon, Load, PhotoButton, useSum } from "@/components/ui";

export default function OrderPage() {
  const { id } = useParams<{ id: string }>(), { t, lang, menu, me, setCart, toast, reload: refresh } = useStore(), s = menu!.settings, sum = useSum(), router = useRouter(), { busy, run } = useRun();
  const { data: o, setData, error, reload } = useApi<Order>(me ? `orders/${id}` : null);
  useEffect(() => { const again = () => { if (!document.hidden) reload(); }; const timer = setInterval(again, 20000); document.addEventListener("visibilitychange", again); return () => { clearInterval(timer); document.removeEventListener("visibilitychange", again); }; }, [reload]);
  if (!me) return <GuestNote />;
  if (!o) return <Load error={error} reload={reload} />;
  const steps = ["new", "accepted", "ready", "done"] as const, at = steps.indexOf(o.status as "new");
  const post = (body: object) => run(async () => { try { setData(await api<Order>(`orders/${id}`, "POST", body)); refresh(); } catch (e) { reload(); throw e; } });
  const pays = o.pay === "card" && o.status !== "cancelled", known = o.kind === "pickup" || o.delivery_fee !== null;
  return (
    <div className="stack">
      <header><h1>{t("order.title", { n: o.number })}</h1><p className="muted">{formatStamp(o.created_at, lang)}</p></header>
      {o.status === "cancelled" ? <p className="warn">{t("status.cancelled")}</p> :
        <ol className="steps">{steps.map((x, i) => <li key={x} className={i <= at ? "on" : ""} aria-current={i === at ? "step" : undefined}>{t(statusLabel({ status: x, kind: o.kind }))}</li>)}</ol>}
      {o.status === "new" && <p className="muted">{t("order.sentText")}</p>}
      {pays && <section className="panel">
        <b className={`paid ${o.paid}`}>{t(`paid.${o.paid}` as TextKey)}</b>
        {(o.paid === "no" || o.paid === "rejected") && (known && s.cardNumber ? <>
          <p>{t("order.cardText", { sum: sum(o.total) })}</p>
          <div className="bank"><span><strong>{s.cardNumber}</strong>{s.cardOwner}</span><button className="round" aria-label={t("order.copy")} onClick={() => navigator.clipboard.writeText(s.cardNumber.replace(/\s/g, "")).then(() => toast(t("order.copied")), () => {})}><Icon name="copy" /></button></div>
          <PhotoButton className="btn wide" label={t("order.receipt")} onDone={(receipt) => post({ receipt })} />
        </> : <p>{t("order.cardWait")}</p>)}
      </section>}
      <ul className="plain">{o.items.map((i, k) => <li key={k}><span>{i.qty} × {pick(i, lang, "name")}{pick(i, lang, "v") && `, ${pick(i, lang, "v")}`}</span><b>{sum(i.price * i.qty)}</b></li>)}</ul>
      <dl className="totals">
        {o.discount > 0 && <div><dt>{t("order.discount")}</dt><dd>−{sum(o.discount)}</dd></div>}
        {o.points_used > 0 && <div><dt>{t("order.pointsUsed")}</dt><dd>−{sum(o.points_used)}</dd></div>}
        {o.kind === "delivery" && <div><dt>{t("order.fee")}</dt><dd>{o.delivery_fee === null ? t("order.feeAsk") : o.delivery_fee ? sum(o.delivery_fee) : t("order.free")}</dd></div>}
        <div className="sum"><dt>{t("order.total")}</dt><dd>{sum(o.total)}</dd></div>
      </dl>
      <p className="note"><b>{t(`order.${o.kind}`)}</b>{o.address || (o.kind === "pickup" ? (lang === "ru" && s.addressRu) || s.addressUz : "")}</p>
      <p className="note"><b>{t("order.when")}</b>{o.wanted_at ? formatDay(o.wanted_at, lang) : t("order.asap")}</p>
      {o.status === "done" && o.items.every((i) => menu!.products.some((p) => p.id === i.id)) && <button className="btn wide" onClick={() => { setCart(o.items.map(({ id, variant, qty }) => ({ id, variant, qty }))); router.push("/cart"); }}>{t("order.again")}</button>}
      <a className="btn ghost wide" href={`tel:${s.phone.replace(/[^\d+]/g, "")}`}><Icon name="phone" />{t("order.call")}</a>
      {o.status === "new" && <button className="link danger" disabled={busy} onClick={async () => { if (await ask(t("order.cancelAsk"))) post({ cancel: true }); }}>{t("order.cancel")}</button>}
    </div>
  );
}
