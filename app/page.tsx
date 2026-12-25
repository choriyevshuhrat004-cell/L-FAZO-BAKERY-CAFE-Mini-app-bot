"use client";
import Link from "next/link";
import { useState } from "react";
import { pick } from "@/lib/i18n";
import { statusLabel } from "@/lib/status";
import type { Order, Product, Req } from "@/lib/types";
import { useApi, useStore } from "@/components/store";
import { Tilt } from "@/components/fx";
import { Garland, NewYearScene, useNewYear } from "@/components/newyear";
import { Icon, ProductCard, ProductSheet } from "@/components/ui";

export default function Home() {
  const { t, lang, menu, me } = useStore(), m = menu!, s = m.settings, year = useNewYear();
  const [open, setOpen] = useState<Product | null>(null);
  const mine = useApi<{ orders: Order[]; requests: Req[] }>(me ? "orders" : null);
  const active = mine.data?.orders.filter((o) => !["done", "cancelled"].includes(o.status)) ?? [];
  const hits = m.products.filter((p) => p.hit && p.available);
  const top = (
    <>
      <header className="brand"><img src="/logo.png" width="659" height="191" alt={t("app.name")} /></header>
      <section className="hero">
        <Tilt>
          <div className="hero-photo"><img src="/hero.webp" width="1024" height="1000" alt="" /></div>
          {year && <Garland />}
          <p>{t(s.open ? "home.open" : "home.closed")}</p>
          <div className="hero-tab"><Link className="btn" href="/menu">{t("home.order")}</Link></div>
        </Tilt>
      </section>
    </>
  );
  return (
    <>
      {year ? <NewYearScene year={year}>{top}</NewYearScene> : top}
      {active.map((o) => <Link key={o.id} className="track" href={`/orders/${o.id}`}><span><b>{t("home.active", { n: o.number })}</b>{t(statusLabel(o))}</span><Icon name="chevron" /></Link>)}
      {s.coffeeDeal && <Link className="deal" href="/menu?c=sendvich">{t("deal.coffee")}</Link>}
      {hits.length > 0 && <section><div className="head"><h2>{t("home.hits")}</h2><Link href="/menu">{t("home.all")}</Link></div><div className="rail">{hits.map((p) => <ProductCard key={p.id} p={p} onOpen={setOpen} />)}</div></section>}
      <section className="services">
        <Link href="/cake"><img src="/menu/medovik.webp" alt="" /><span><b>{t("home.cake")}</b>{t("home.cakeText")}</span><Icon name="chevron" /></Link>
        <Link href="/table"><img src="/kafe.webp" alt="" /><span><b>{t("home.table")}</b>{t("home.tableText")}</span><Icon name="chevron" /></Link>
      </section>
      {m.promos.length > 0 && <section><div className="head"><h2>{t("home.news")}</h2></div><div className="news">
        {m.promos.map((p) => <Link key={p.id} href={p.cat ? `/menu?c=${p.cat}` : "/menu"}>{p.image && <img src={p.image} alt="" loading="lazy" />}<span><b>{pick(p, lang, "title")}</b>{pick(p, lang, "text")}</span></Link>)}
      </div></section>}
      {me && s.cashback > 0 && <Link className="points" href="/profile"><b>{t("home.points", { n: me.points })}</b><span>{t("home.pointsText", { n: s.cashback })}</span></Link>}
      {open && <ProductSheet p={open} onClose={() => setOpen(null)} />}
    </>
  );
}
