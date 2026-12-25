/** "90 123-45-67" yoki "+998901234567" → "+998901234567"; noto‘g‘ri bo‘lsa null. */
export function cleanPhone(s: string) {
  const d = s.replace(/\D/g, "");
  if (d.length === 9) return `+998${d}`;
  if (d.startsWith("998")) return d.length === 12 ? `+${d}` : null;
  return s.trim().startsWith("+") && d.length >= 10 && d.length <= 15 ? `+${d}` : null;
}
