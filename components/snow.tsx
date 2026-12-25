"use client";
import { useEffect } from "react";
import { useTiltVars } from "./fx";

type Flake = { x: number; y: number; z: number; sway: number; spin: number; kind: number };
const flake = (): Flake => ({ x: Math.random(), y: Math.random(), z: Math.random(), sway: Math.random() * 6.3, spin: (Math.random() - 0.5) * 1.6, kind: Math.floor(Math.random() * 3) });

/** Olti qirrali qor kristalli; har turining shoxchalari boshqacha. */
function crystal(kind: number, color: string) {
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = c.height = 96; g.translate(48, 48); g.strokeStyle = color; g.lineCap = "round";
  const twigs = [[16, 12], [28, 14], [38, 7]].slice(kind === 1 ? 1 : 0);
  for (let i = 0; i < 6; i++) {
    g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -44); g.stroke();
    g.lineWidth = 4; g.beginPath();
    for (const [at, len] of twigs) for (const s of [-1, 1]) { g.moveTo(0, -at); g.lineTo(s * len * 0.8, -at - len * 0.6); }
    if (kind === 2) { g.moveTo(0, -14); g.lineTo(12.1, -7); }
    g.stroke(); g.rotate(Math.PI / 3);
  }
  return c;
}

/**
 * 3D qor: yaqindagi kristallar yirik, tez va o‘z o‘qi atrofida aylanadi, uzoqdagilari mayda.
 * scene — bayram manzarasi ichida; aks holda butun sahifa ortida, yozuv va tugmalarni to‘smaydi.
 */
export function Snow({ on, scene = false }: { on: boolean; scene?: boolean }) {
  const ref = useTiltVars<HTMLCanvasElement>();
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext("2d");
    if (!g) return;
    const still = !on || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const color = scene ? "#fff" : "#8fb0c4", sprites = [0, 1, 2].map((k) => crystal(k, color));
    const flakes = Array.from({ length: scene ? 70 : 44 }, flake).sort((a, b) => a.z - b.z), near = scene ? 0.72 : 0.45;
    const solid = scene ? cv.parentElement!.querySelectorAll(".hero-tab, .hero p") : [];
    let w = 0, h = 0, d = 1, frame = 0, last = 0, visible = true;
    const draw = (now: number) => {
      const dt = last ? Math.min(now - last, 50) / 1000 : 0; last = now;
      const tx = Number(cv.style.getPropertyValue("--tx")) || 0;
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.fillStyle = color;
      for (const f of flakes) {
        f.y += dt * (0.03 + f.z * 0.08); if (f.y > 1.04) { f.y = -0.04; f.x = Math.random(); }
        const raw = f.x * w + Math.sin(now / 1500 + f.sway) * (4 + f.z * 14) - tx * f.z * 50, x = ((raw % w) + w) % w, y = f.y * h;
        g.globalAlpha = 0.35 + f.z * 0.5;
        if (f.z < near) { g.beginPath(); g.arc(x, y, 0.9 + f.z * 2, 0, 6.3); g.fill(); continue; }
        // Ikki o‘qda aylanish: tekis burilish va yon tomonga ag‘darilish.
        const size = scene ? 8 + (f.z - near) * 46 : 9 + (f.z - near) * 32, turn = f.sway + now / 1000 * f.spin, tip = Math.cos(f.sway * 2 + now / 1300);
        g.save(); g.translate(x, y); g.rotate(turn * 0.5); g.scale(Math.sign(tip) * Math.max(0.12, Math.abs(tip)), 1); g.rotate(turn);
        g.drawImage(sprites[f.kind], -size / 2, -size / 2, size, size); g.restore();
      }
      if (!solid.length) return;
      // Qor yozuvlarni to‘smasin: tugma va belgi ustidagi qor o‘chiriladi, go‘yo orqasidan o‘tadi.
      const o = cv.getBoundingClientRect();
      g.save(); g.globalCompositeOperation = "destination-out"; g.globalAlpha = 1;
      for (const el of solid) {
        const b = el.getBoundingClientRect(), r = b.height / 2, l = b.left - o.left, m = b.top - o.top + r;
        g.beginPath(); g.arc(l + r, m, r, Math.PI / 2, Math.PI * 1.5); g.arc(l + b.width - r, m, r, -Math.PI / 2, Math.PI / 2); g.fill();
      }
      g.restore();
    };
    const loop = (now: number) => { draw(now); frame = requestAnimationFrame(loop); };
    const run = () => { cancelAnimationFrame(frame); last = 0; if (!still && visible && !document.hidden) frame = requestAnimationFrame(loop); };
    const size = new ResizeObserver(() => { d = Math.min(devicePixelRatio || 1, 2); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * d; cv.height = h * d; draw(last); });
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
    size.observe(cv); seen.observe(cv); document.addEventListener("visibilitychange", run);
    return () => { cancelAnimationFrame(frame); size.disconnect(); seen.disconnect(); document.removeEventListener("visibilitychange", run); };
  }, [on, scene, ref]);
  return <canvas ref={ref} className={scene ? "snow" : "snow page-snow"} aria-hidden="true" />;
}
