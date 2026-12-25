"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { pick } from "@/lib/i18n";
import type { Product } from "@/lib/types";
import { useStore } from "@/components/store";
import { Empty, Icon, ProductCard, ProductSheet } from "@/components/ui";

const plain = (s: string) => s.toLowerCase().replace(/[‘’'`ʻ]/g, "").replace(/ё/g, "е");
export default function MenuPage() {
  const { t, lang, menu, cart } = useStore(), m = menu!;
  const [open, setOpen] = useState<Product | null>(null), [find, setFind] = useState(""), [cur, setCur] = useState("");
  const chips = useRef<HTMLDivElement>(null);
  const words = plain(find).split(/\s+/).filter(Boolean);
  const cats = m.categories.map((c) => ({ ...c, items: m.products.filter((p) => p.category_id === c.id && words.every((w) => plain(`${p.name_uz} ${p.name_ru} ${c.name_uz} ${c.name_ru}`).includes(w))) })).filter((c) => c.items.length);
  const n = cart.reduce((s, i) => s + i.qty, 0);
  const go = (slug: string, smooth = true) => document.getElementById(`c-${slug}`)?.scrollIntoView({ behavior: smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto" });
  useEffect(() => { const c = new URLSearchParams(location.search).get("c"); if (c) setTimeout(() => go(c, false), 60); }, []);
  useEffect(() => {
    const seen = () => {
      const all = [...document.querySelectorAll<HTMLElement>("[data-cat]")];
      const at = all.filter((e) => e.getBoundingClientRect().top < 170).pop() ?? all[0];
      setCur(at?.dataset.cat ?? "");
    };
    seen(); addEventListener("scroll", seen, { passive: true });
    return () => removeEventListener("scroll", seen);
  }, [find]);
  useEffect(() => { const b = chips.current?.querySelector<HTMLElement>("[aria-current=true]"); if (b) chips.current!.scrollTo({ left: b.offsetLeft - 60, behavior: "auto" }); }, [cur]);
  return (
    <>
      <div className="menu-top">
        <label className="search"><Icon name="search" /><input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder={t("menu.search")} aria-label={t("menu.search")} /></label>
        <div className="chips" ref={chips}>{cats.map((c) => <button key={c.id} aria-current={cur === c.slug} onClick={() => go(c.slug)}>{pick(c, lang, "name")}</button>)}</div>
      </div>
      {!cats.length && <Empty head={t("menu.none")} text={t("menu.noneText")} />}
      {cats.map((c) => (
        <section key={c.id} id={`c-${c.slug}`} data-cat={c.slug} className="cat"><h2>{pick(c, lang, "name")}</h2>
          <div className="grid">{c.items.map((p) => <ProductCard key={p.id} p={p} onOpen={setOpen} />)}</div>
        </section>
      ))}
      {n > 0 && <div className="float"><Link className="btn wide" href="/cart">{t("menu.toCart", { n })}</Link></div>}
      {open && <ProductSheet p={open} onClose={() => setOpen(null)} />}
    </>
  );
}
