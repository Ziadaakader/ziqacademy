// Read historical labels without assuming a level or an unspecified maths track.
export function ibLabel(raw: string) {
  const name = raw.trim().replace(/\s+/g, " ").replace(/^(IB\s+)+/i, "")
    .replace(/^math(?:s|ematics)?\b\s*:?\s*/i, "Maths ")
    .replace(/^Maths Analysis (?:and|&) Approaches\b/i, "Maths AA")
    .replace(/^Maths Applications (?:and|&) Interpretation\b/i, "Maths AI")
    .replace(/^Maths (aa|ai)\b/i, x => "Maths " + x.slice(-2).toUpperCase())
    .replace(/^Sports?,? Exercise and Health Sciences?\b/i, "SEHS")
    .replace(/\s+(sl|hl)$/i, x => x.toUpperCase()).trim();
  return "IB " + name;
}

export function subjectOptions(names: string[]) {
  const bases = new Set<string>(["IB Maths AA", "IB Maths AI"]);
  for (const name of names.filter(Boolean)) {
    const base = ibLabel(name).replace(/ (SL|HL)$/, "");
    if (!/^IB Maths\b/i.test(base)) bases.add(base);
  }
  return Array.from(bases).flatMap(base => [base + " SL", base + " HL"]);
}

export function qualified(raw: string): string | null {
  const label = ibLabel(raw);
  if (label.length > 90 || !/^IB .+ (SL|HL)$/.test(label) || /[,;<>]/.test(label)) return null;
  const base = label.slice(3, -3);
  if (/\b(SL|HL|IB)\b/i.test(base)) return null;
  if (/^Maths\b/i.test(base) && !/^Maths (AA|AI)$/i.test(base)) return null;
  return label;
}

export function selections(values: unknown): string[] | null {
  if (!Array.isArray(values) || values.length > 40) return null;
  const labels = values.map(v => typeof v === "string" ? qualified(v) : null);
  return labels.includes(null) ? null : Array.from(new Set(labels as string[]));
}

export function bookable(studied: string[]) {
  const options = new Set<string>();
  for (const raw of studied) {
    const label = qualified(raw);
    if (!label) continue;
    options.add(label.replace(/ HL$/, " SL"));
    options.add(label);
  }
  return Array.from(options);
}

export function teachesSubject(studied: string[], requested: string) {
  const label = qualified(requested);
  return !!label && bookable(studied).some(x => x.toLowerCase() === label.toLowerCase());
}
