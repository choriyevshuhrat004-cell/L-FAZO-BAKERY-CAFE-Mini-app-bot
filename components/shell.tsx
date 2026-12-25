"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { isWinter, tashkent } from "@/lib/format";
import { webApp } from "./client";
import { useMotion } from "./fx";
import { Greeting } from "./greeting";
import { useNewYear } from "./newyear";
import { Snow } from "./snow";
import { StoreProvider, useStore } from "./store";
import { Icon, Load } from "./ui";

const NAV = [["/", "home", "nav.home"], ["/menu", "menu", "nav.menu"], ["/cart", "cart", "nav.cart"], ["/profile", "user", "nav.profile"]] as const;
function Frame({ children }: { children: ReactNode }) {
  const { t, menu, error, reload, cart } = useStore(), path = usePathname(), router = useRouter();
  const n = cart.reduce((s, i) => s + i.qty, 0), root = path === "/";
  useEffect(() => {
    const w = webApp();
    if (!w?.initData || !w.isVersionAtLeast("6.1")) return;
    if (root) { w.BackButton.hide(); return; }
    // Botdan to‘g‘ridan-to‘g‘ri ichki sahifaga kirilganda tarix bo‘sh bo‘ladi.
    const back = () => (window.history.length > 1 ? router.back() : router.push("/"));
    w.BackButton.show(); w.BackButton.onClick(back);
    return () => w.BackButton.offClick(back);
  }, [root, router]);
  useMotion(menu?.settings.effects ?? true);
  const festive = useNewYear() !== null && !path.startsWith("/admin");
  useEffect(() => { document.documentElement.classList.toggle("ny", festive); }, [festive]);
  const winter = !!menu?.settings.winter && isWinter(tashkent()) && !path.startsWith("/admin");
  useEffect(() => { document.documentElement.classList.toggle("winter", winter); }, [winter]);
  useEffect(() => { window.scrollTo(0, 0); }, [path]);
  return (
    <>
      {winter && <Snow on={menu!.settings.effects} />}
      <main className={path.startsWith("/admin") ? "page admin" : "page"}>{menu ? children : <Load error={error} reload={reload} />}</main>
      {menu?.settings.voiceApp && !/^\/(admin|orders)/.test(path) && <Greeting home={root} />}
      <nav className="tabbar" aria-label={t("nav.label")}>
        {NAV.map(([href, icon, key]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}><i><Icon name={icon} />{icon === "cart" && n > 0 && <b>{n}</b>}</i><span>{t(key)}</span></Link>)}
      </nav>
    </>
  );
}
export const Shell = ({ children }: { children: ReactNode }) => <StoreProvider><Frame>{children}</Frame></StoreProvider>;
