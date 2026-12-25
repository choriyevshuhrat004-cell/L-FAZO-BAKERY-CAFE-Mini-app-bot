"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "./store";
import { Icon } from "./ui";

const KEY = "salom";
const heard = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return true; } };
const remember = () => { try { localStorage.setItem(KEY, "1"); } catch { /* maxfiy rejim */ } };

/**
 * Ilova birinchi ochilganda mijoz tilida ovozli salom.
 * Telefon ovozni o‘zi boshlashga ruxsat bermasa, ekranga birinchi teginishda yangraydi.
 */
export function Greeting({ home }: { home: boolean }) {
  const { t, lang } = useStore(), audio = useRef<HTMLAudioElement | null>(null), [on, setOn] = useState(false);
  const stop = useCallback(() => audio.current?.pause(), []);
  const play = useCallback(async () => {
    const a = (audio.current ??= new Audio()), src = `/salom-${lang}.mp3`;
    if (!a.src.endsWith(src)) a.src = src;
    a.currentTime = 0; a.onplay = () => setOn(true); a.onpause = a.onended = () => setOn(false);
    try { await a.play(); remember(); return true; } catch { return false; }
  }, [lang]);
  useEffect(() => {
    if (heard()) return;
    let live = true;
    const tap = (e: Event) => {
      if ((e.target as Element | null)?.closest?.(".speak")) return; // tugma o‘zi boshqaradi
      removeEventListener("click", tap, true);
      if (!heard()) play();
    };
    play().then((ok) => { if (!ok && live) addEventListener("click", tap, true); });
    return () => { live = false; removeEventListener("click", tap, true); };
  }, [play]);
  useEffect(() => {
    const hide = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); stop(); }; // til almashsa yoki sahifa yopilsa jim bo‘ladi
  }, [stop, lang]);
  if (!on && !home) return null;
  return <button type="button" className={on ? "speak on" : "speak"} aria-label={t(on ? "voice.stop" : "voice.play")} onClick={() => (on ? stop() : play())}><Icon name={on ? "mute" : "sound"} />{on && <span>{t("voice.stop")}</span>}</button>;
}
