"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { translator, toLang, type Lang, type T, type TextKey } from "@/lib/i18n";
import type { User } from "@/lib/api";
import type { Menu } from "@/lib/types";
import { api, errorKey, haptic, webApp } from "./client";

export type CartItem = { id: number; variant: number; qty: number };
type Store = {
  t: T; lang: Lang; setLang: (l: Lang) => void;
  menu: Menu | null; me: User | null; ready: boolean; error: TextKey | null; reload: () => Promise<void>;
  cart: CartItem[]; add: (id: number, variant: number, by: number) => void; setCart: (c: CartItem[]) => void;
  toast: (text: string, bad?: boolean) => void;
};
const Ctx = createContext<Store>(null!);
export const useStore = () => useContext(Ctx);
export const useT = () => useStore().t;

const load = <V,>(key: string, or: V): V => { try { return JSON.parse(localStorage.getItem(key) ?? "") as V; } catch { return or; } };
const save = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* maxfiy rejim */ } };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("uz");
  const [menu, setMenu] = useState<Menu | null>(null), [me, setMe] = useState<User | null>(null);
  const [ready, setReady] = useState(false), [error, setError] = useState<TextKey | null>(null);
  const [cart, setCartState] = useState<CartItem[]>([]);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const wrap = useRef<HTMLDivElement>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const t = useMemo(() => translator(lang), [lang]);

  const setCart = useCallback((c: CartItem[]) => { setCartState(c); save("cart", c); }, []);
  const add = useCallback((id: number, variant: number, by: number) => {
    haptic("tap");
    setCartState((c) => {
      const has = c.some((i) => i.id === id && i.variant === variant);
      const next = (has ? c.map((i) => (i.id === id && i.variant === variant ? { ...i, qty: Math.min(50, i.qty + by) } : i)) : [...c, { id, variant, qty: by }]).filter((i) => i.qty > 0);
      save("cart", next);
      return next;
    });
  }, []);
  const toast = useCallback((text: string, bad?: boolean) => {
    setNote({ text, bad }); haptic(bad ? "error" : "success");
    clearTimeout(timer.current); timer.current = setTimeout(() => setNote(null), bad ? 5000 : 2200);
  }, []);
  const reload = useCallback(async () => {
    setError(null);
    try {
      const [m, u] = await Promise.all([api<Menu>("menu"), webApp()?.initData ? api<User>("me").catch((e) => { toast(translator(load("lang", "uz"))(errorKey(e)), true); return null; }) : null]);
      setMenu(m); setMe(u);
      if (u) { setLangState(u.lang); save("lang", u.lang); }
    } catch (e) { setError(errorKey(e)); }
    setReady(true);
  }, [toast]);
  const setLang = useCallback((l: Lang) => {
    setLangState(l); save("lang", l);
    setMe((u) => (u ? { ...u, lang: l } : u));
    if (webApp()?.initData) api("me", "PATCH", { lang: l }).catch(() => {});
  }, []);

  useEffect(() => {
    setLangState(load<Lang>("lang", toLang(webApp()?.initDataUnsafe?.user?.language_code)));
    setCartState(load<CartItem[]>("cart", []));
    const w = webApp();
    if (w?.initData) {
      w.ready(); w.expand();
      if (w.isVersionAtLeast("6.1")) { w.setHeaderColor("#fdf0e1"); w.setBackgroundColor("#fdf0e1"); }
      if (w.isVersionAtLeast("7.10")) w.setBottomBarColor?.("#fffaf4");
      if (w.isVersionAtLeast("7.7")) w.disableVerticalSwipes?.();
    }
    reload();
  }, [reload]);
  // Ochiq oyna (dialog) ustida ham ko‘rinishi uchun har safar eng ustki qatlamga chiqariladi.
  useEffect(() => { const w = wrap.current; if (!w?.showPopover) return; if (w.matches(":popover-open")) w.hidePopover(); if (note) w.showPopover(); }, [note]);
  useEffect(() => { document.documentElement.lang = lang === "ru" ? "ru" : "uz-Latn"; }, [lang]);

  return (
    <Ctx.Provider value={{ t, lang, setLang, menu, me, ready, error, reload, cart, add, setCart, toast }}>
      {children}
      <div ref={wrap} popover="manual" className="toast-wrap" role="status" aria-live="polite">{note && <div className={note.bad ? "toast bad" : "toast"}>{note.text}</div>}</div>
    </Ctx.Provider>
  );
}
/** Amalni bajaradi, xato bo‘lsa xabar ko‘rsatadi. */
export function useRun() {
  const { t, toast } = useStore(), [busy, setBusy] = useState(false);
  const run = useCallback(async <R,>(fn: () => Promise<R>): Promise<R | undefined> => {
    setBusy(true);
    try { return await fn(); } catch (e) { toast(t(errorKey(e)), true); } finally { setBusy(false); }
  }, [t, toast]);
  return { busy, run };
}
export function useApi<R>(path: string | null) {
  const [data, setData] = useState<R | null>(null), [error, setError] = useState<TextKey | null>(null);
  const reload = useCallback(async () => {
    if (!path) return;
    setError(null);
    try { setData(await api<R>(path)); } catch (e) { setError(errorKey(e)); }
  }, [path]);
  useEffect(() => { setData(null); reload(); }, [reload]);
  return { data, setData, error, reload };
}
