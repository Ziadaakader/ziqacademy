// Null is an intentional blank. Undefined means invalid input.
export function scoreValue(value: unknown, atar = false): number | null | undefined {
  if (value == null || value === "") return null;
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const raw = String(value).trim();
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(raw)) return undefined;
  const n = Number(raw);
  if (atar) return n <= 99.95 ? n : undefined;
  return n >= 24 && n <= 45 && Number.isInteger(n * 4) ? n : undefined;
}
