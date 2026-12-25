"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { webApp } from "./client";

/** 3D effektlar: faqat transform va opacity ishlatiladi, shuning uchun telefon qizimaydi. */
const items = new Set<HTMLElement>();
const allowed = () => !document.documentElement.classList.contains("flat") && !matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (n: number) => Math.max(-1, Math.min(1, n));
const apply = (el: HTMLElement, x: number, y: number) => { el.style.setProperty("--tx", x.toFixed(3)); el.style.setProperty("--ty", y.toFixed(3)); };

/** Telefon qiyalashi. Boshlang‘ich holat asta moslashadi: telefon qanday ushlansa, o‘sha “to‘g‘ri” hisoblanadi. */
export function useMotion(on: boolean) {
  useEffect(() => {
    document.documentElement.classList.toggle("flat", !on);
    if (!allowed()) { items.forEach((el) => apply(el, 0, 0)); return; }
    let base: [number, number] | null = null, frame = 0;
    const move = (beta: number, gamma: number) => {
      base = base ? [base[0] + (beta - base[0]) * 0.02, base[1] + (gamma - base[1]) * 0.02] : [beta, gamma];
      const x = clamp((gamma - base[1]) / 22), y = clamp((beta - base[0]) / 22);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => items.forEach((el) => { if (!el.dataset.held) apply(el, x, y); }));
    };
    const w = webApp(), sensor = w?.initData && w.isVersionAtLeast("8.0") ? w.DeviceOrientation : undefined;
    if (w && sensor) {
      const read = () => { if (sensor.beta !== null && sensor.gamma !== null) move((sensor.beta * 180) / Math.PI, (sensor.gamma * 180) / Math.PI); };
      sensor.start({ refresh_rate: 33 }); w.onEvent("deviceOrientationChanged", read);
      return () => { cancelAnimationFrame(frame); sensor.stop(); w.offEvent("deviceOrientationChanged", read); };
    }
    const read = (e: DeviceOrientationEvent) => { if (e.beta !== null && e.gamma !== null) move(e.beta, e.gamma); };
    addEventListener("deviceorientation", read);
    return () => { cancelAnimationFrame(frame); removeEventListener("deviceorientation", read); };
  }, [on]);
}

/** Elementga --tx/--ty qiyalik qiymatlarini berib turadi. */
export function useTiltVars<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => { const el = ref.current!; items.add(el); return () => { items.delete(el); }; }, []);
  return ref;
}

/** Ichidagi qatlamlar telefon qiyalashi yoki barmoq harakatiga qarab buriladi. */
export function Tilt({ className = "", children }: { className?: string; children: ReactNode }) {
  const ref = useTiltVars<HTMLDivElement>();
  const free = () => { const el = ref.current!; delete el.dataset.held; apply(el, 0, 0); };
  return (
    <div ref={ref} className={`tilt ${className}`} onPointerLeave={free} onPointerUp={free} onPointerCancel={free}
      onPointerMove={(e) => { if (!allowed()) return; const el = ref.current!, r = el.getBoundingClientRect(); el.dataset.held = "1"; apply(el, clamp(((e.clientX - r.left) / r.width) * 2 - 1), clamp(((e.clientY - r.top) / r.height) * 2 - 1)); }}>
      <div className="tilt-in">{children}</div>
    </div>
  );
}

/** Tanlangan taom aylanib savatga uchadi. */
export function flyToCart(from: Element | null | undefined) {
  const cart = document.querySelector<HTMLElement>('.tabbar a[href="/cart"] i');
  if (!from || !cart || !allowed()) return;
  const a = from.getBoundingClientRect(), b = cart.getBoundingClientRect(), size = Math.min(a.width, a.height, 190);
  const img = from.cloneNode() as HTMLElement;
  img.removeAttribute("loading"); img.className = "fly"; img.setAttribute("aria-hidden", "true");
  Object.assign(img.style, { width: `${size}px`, height: `${size}px`, left: `${a.left + a.width / 2 - size / 2}px`, top: `${a.top + a.height / 2 - size / 2}px` });
  document.body.append(img);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const at = (x: number, y: number, s: number, r: number, o = 1) => ({ transform: `perspective(900px) translate3d(${x}px,${y}px,0) rotateY(${r}deg) rotateX(${r / 9}deg) scale(${s})`, opacity: o });
  const anim = img.animate([at(0, 0, 1, 0), { ...at(dx * 0.25, -50, 0.85, 150), offset: 0.35 }, at(dx, dy, 0.12, 540, 0.6)], { duration: 750, easing: "cubic-bezier(.45,.05,.55,.95)" });
  anim.onfinish = () => { img.remove(); cart.animate([{ transform: "none" }, { transform: "perspective(200px) translateY(-6px) rotateY(180deg) scale(1.25)" }, { transform: "perspective(200px) rotateY(360deg)" }], { duration: 450, easing: "ease-out" }); };
  anim.oncancel = () => img.remove();
}
