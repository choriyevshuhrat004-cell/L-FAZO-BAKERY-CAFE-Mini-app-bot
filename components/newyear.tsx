"use client";
import type { CSSProperties, ReactNode } from "react";
import { newYearOf, tashkent } from "@/lib/format";
import { useTiltVars } from "./fx";
import { Snow } from "./snow";
import { useStore } from "./store";

/** Yangi yil bezagi: archa shoxlari, 3D sharlar, chiroqlar va qor. */
export const useNewYear = () => { const { menu } = useStore(); return menu?.settings.newYear ? newYearOf(tashkent()) : null; };

/** Bitta archa shoxi: tanasi egri chiziq, ninalari ikki tomonga. */
const needles = Array.from({ length: 46 }, (_, i) => {
  const k = i / 45, x = 4 + k * 150, y = 10 + k * k * 46, len = 30 * (1 - k * 0.62), a = 0.55 + k * 0.5;
  return [1, -1].map((side) => { const r = a + side * (0.85 - k * 0.25); return `M${x.toFixed(1)} ${y.toFixed(1)}l${(Math.cos(r) * len).toFixed(1)} ${(Math.sin(r) * len).toFixed(1)}`; });
});
const layer = (n: number) => needles.filter((_, i) => i % 3 === n).flat().join("");
const Branch = ({ className }: { className: string }) => (
  <svg className={`branch ${className}`} viewBox="-6 -24 190 120" aria-hidden="true" fill="none" strokeLinecap="round">
    <path d={layer(0)} stroke="#0f2a20" strokeWidth="3.4" /><path d={layer(1)} stroke="#2f6b4d" strokeWidth="2.6" /><path d={layer(2)} stroke="#4f8f69" strokeWidth="2" />
    <path d="M0 9Q80 12 156 57" stroke="#5a3d2b" strokeWidth="3" />
  </svg>
);
const BALLS = [["gold", "6%", 74, 46, 1.2], ["red", "21%", 40, 34, 0.7], ["cream", "80%", 50, 32, 0.8], ["red", "91%", 92, 42, 1.3]] as const;
const BULBS = Array.from({ length: 11 }, (_, i) => { const k = (i + 0.5) / 11, u = (k * 2) % 1; return { x: k * 340, y: 8 + 4 * 26 * u * (1 - u) }; });

export function NewYearScene({ year, children }: { year: number; children: ReactNode }) {
  const { t, menu } = useStore(), ref = useTiltVars<HTMLElement>();
  return (
    <section ref={ref} className="ny-scene">
      <Branch className="left" /><Branch className="right" />
      {BALLS.map(([color, left, drop, size, depth], i) => (
        <span key={i} className={`ball ${color}`} aria-hidden="true" style={{ left, "--drop": `${drop}px`, "--s": `${size}px`, "--d": depth, animationDelay: `${-i * 0.9}s` } as CSSProperties}><i /></span>
      ))}
      {children}
      <h1>{t("ny.title", { year })}</h1>
      <Snow on={menu!.settings.effects} scene />
      <svg className="drift" viewBox="0 0 390 44" preserveAspectRatio="none" aria-hidden="true"><path d="M0 26Q60 2 132 20T262 18T390 14V45H0Z" /></svg>
    </section>
  );
}
export const Garland = () => (
  <svg className="garland" viewBox="0 0 340 50" aria-hidden="true">
    <path d="M0 8Q85 60 170 8Q255 60 340 8" fill="none" stroke="#17382b" strokeWidth="2" />
    {BULBS.map((b, i) => <g key={i} style={{ animationDelay: `${(i % 4) * -0.6}s` }}><circle cx={b.x} cy={b.y + 6} r="10" className="glow" /><circle cx={b.x} cy={b.y + 6} r="4.6" /></g>)}
  </svg>
);
