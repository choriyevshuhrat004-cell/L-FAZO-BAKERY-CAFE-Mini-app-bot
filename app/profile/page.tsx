"use client";
import Link from "next/link";
import { useState } from "react";
import { formatDay, formatStamp } from "@/lib/format";
import { statusLabel } from "@/lib/status";
import type { Order, Req } from "@/lib/types";
import { api, openUrl } from "@/components/client";
import { useApi, useRun, useStore } from "@/components/store";
import { Tilt } from "@/components/fx";
import { GuestNote, Icon, Load, useSum } from "@/components/ui";

export default function Profile() {
  const { t, lang, setLang, me, menu } = useStore(), s = menu!.settings, sum = useSum();
  const [news, setNews] = useState(me?.news ?? true), { run, busy } = useRun();
  const h = useApi<{ orders: Order[]; requests: Req[] }>(me ? "orders" : null), address = lang === "ru" && s.addressRu ? s.addressRu : s.addressUz;
  return (
    <div className="stack">
      {me ? <>
        <Tilt><section className="wallet"><span>{t("profile.points")}</span><strong>{me.points.toLocaleString("ru-RU")}</strong><p>{t("profile.pointsText", { n: s.maxPoints })}</p></section></Tilt>
        {me.is_admin && <Link className="btn wide" href="/admin">{t("profile.admin")}</Link>}
        <section><h2>{t("profile.orders")}</h2>
          {!h.data ? <Load error={h.error} reload={h.reload} /> : h.data.orders.length ? <ul className="history">{h.data.orders.map((o) => <li key={o.id}><Link href={`/orders/${o.id}`}><span><b>№{o.number}</b><small>{formatStamp(o.created_at, lang)}</small></span><span><b>{sum(o.total)}</b><small>{t(statusLabel(o))}</small></span></Link></li>)}</ul> : <p className="muted">{t("profile.none")}</p>}
        </section>
        {!!h.data?.requests.length && <section><h2>{t("profile.requests")}</h2><ul className="history">{h.data.requests.map((r) => <li key={r.id}><div><span><b>{t(`${r.kind}.title`)}</b><small>{formatDay(r.data.at, lang)}</small></span><span><b>{t(`req.${r.status}`)}</b>{r.price ? <small>{sum(r.price)}</small> : null}</span></div>{r.reply && <p>{r.reply}</p>}</li>)}</ul></section>}
      </> : <GuestNote />}
      <section><h2>{t("profile.contacts")}</h2><div className="contacts">
        {address && <p>{address}</p>}
        <a href={`tel:${s.phone.replace(/[^\d+]/g, "")}`}><Icon name="phone" />{s.phone}</a>
        {s.instagram && <button onClick={() => openUrl(`https://instagram.com/${s.instagram}`)}><Icon name="camera" />@{s.instagram}</button>}
        {s.mapUrl && <button onClick={() => openUrl(s.mapUrl)}><Icon name="pin" />{t("profile.map")}</button>}
      </div></section>
      {me && <label className="switch"><span>{t("profile.news")}</span><input type="checkbox" role="switch" checked={news} disabled={busy} onChange={(e) => { const on = e.target.checked; setNews(on); run(async () => { try { await api("me", "PATCH", { news: on }); } catch (x) { setNews(!on); throw x; } }); }} /></label>}
      <fieldset className="choice"><legend>{t("profile.lang")}</legend><div>{(["uz", "ru"] as const).map((l) => <button key={l} lang={l} aria-pressed={lang === l} onClick={() => setLang(l)}>{{ uz: "O‘zbekcha", ru: "Русский" }[l]}</button>)}</div></fieldset>
    </div>
  );
}
