"use client";
import type { TextKey } from "@/lib/i18n";
type WebApp = {
  initData: string; initDataUnsafe?: { user?: { language_code?: string } };
  ready(): void; expand(): void; isVersionAtLeast(v: string): boolean;
  setHeaderColor(c: string): void; setBackgroundColor(c: string): void; setBottomBarColor?(c: string): void; disableVerticalSwipes?(): void;
  openLink(url: string): void; openTelegramLink(url: string): void; showConfirm(m: string, cb: (ok: boolean) => void): void;
  onEvent(e: string, cb: () => void): void; offEvent(e: string, cb: () => void): void;
  DeviceOrientation?: { beta: number | null; gamma: number | null; start(p: { refresh_rate: number }): void; stop(): void };
  BackButton: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void };
  HapticFeedback: { notificationOccurred(s: string): void; selectionChanged(): void };
};
export const webApp = () => (typeof window === "undefined" ? undefined : (window as unknown as { Telegram?: { WebApp: WebApp } }).Telegram?.WebApp);
export class ClientError extends Error { constructor(public key: TextKey) { super(key); } }
export const errorKey = (e: unknown): TextKey => (e instanceof ClientError ? e.key : "error.generic");
const auth = () => ({ authorization: `tma ${webApp()?.initData ?? ""}` });

async function send<R>(path: string, init: RequestInit): Promise<R> {
  let r: Response;
  try { r = await fetch(`/api/${path}`, init); } catch { throw new ClientError("error.network"); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ClientError(j.error ?? "error.generic");
  return j as R;
}
export const api = <R = unknown>(path: string, method = "GET", body?: unknown) =>
  send<R>(path, { method, headers: { ...auth(), ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });

export const haptic = (kind: "tap" | "success" | "error") => {
  const w = webApp();
  if (!w?.initData || !w.isVersionAtLeast("6.1")) return;
  if (kind === "tap") w.HapticFeedback.selectionChanged(); else w.HapticFeedback.notificationOccurred(kind);
};
export const ask = (text: string) => new Promise<boolean>((res) => { const w = webApp(); if (w?.initData && w.isVersionAtLeast("6.2")) w.showConfirm(text, res); else res(window.confirm(text)); });
export const openUrl = (url: string) => {
  const w = webApp();
  if (!w?.initData) window.open(url, "_blank", "noopener");
  else if (url.startsWith("https://t.me/")) w.openTelegramLink(url);
  else w.openLink(new URL(url, location.href).href);
};
/** Rasm telefonda kichraytiriladi: tez yuklanadi. */
export async function uploadPhoto(file: File) {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => { throw new ClientError("error.file"); });
  const k = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.84));
  if (!blob) throw new ClientError("error.file");
  return (await send<{ url: string }>("upload", { method: "PUT", headers: auth(), body: blob })).url;
}
