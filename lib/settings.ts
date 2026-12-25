import { z } from "zod";
import { hasDb, one } from "./db";

const sum = z.number().int().min(0).max(100_000_000);
const link = z.string().trim().max(500).refine((s) => !s || /^https:\/\//.test(s));
export const settingsSchema = z.object({
  phone: z.string().trim().min(5).max(30),
  instagram: z.string().trim().regex(/^[\w.]*$/).max(50),
  addressUz: z.string().trim().max(200), addressRu: z.string().trim().max(200),
  mapUrl: link,
  open: z.boolean(),
  deliveryFee: sum.nullable(), freeFrom: sum.nullable(), minOrder: sum,
  cardNumber: z.string().trim().regex(/^[\d ]*$/).max(24), cardOwner: z.string().trim().max(60),
  cashback: z.number().int().min(0).max(50), maxPoints: z.number().int().min(0).max(100),
  coffeeDeal: z.boolean(), effects: z.boolean().default(true), newYear: z.boolean().default(true), winter: z.boolean().default(true), voice: z.boolean().default(true), voiceApp: z.boolean().default(true),
  cakeDays: z.number().int().min(0).max(30),
});
export type Settings = z.infer<typeof settingsSchema>;
export const DEFAULTS: Settings = {
  phone: "+998 95 722 55 22", instagram: "lefazo_uz", addressUz: "", addressRu: "", mapUrl: "",
  open: true, deliveryFee: null, freeFrom: null, minOrder: 0, cardNumber: "", cardOwner: "",
  cashback: 3, maxPoints: 30, coffeeDeal: false, effects: true, newYear: true, winter: true, voice: true, voiceApp: true, cakeDays: 2,
};
export async function getSettings(): Promise<Settings> {
  if (!hasDb()) return DEFAULTS;
  return { ...DEFAULTS, ...(await one<{ value: Partial<Settings> }>("select value from settings where key='main'"))?.value };
}
