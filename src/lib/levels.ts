// SL and HL for tutors and students. Safe to import from the browser and the server.
//
// A tutor records the HIGHEST level they studied in each subject:
//   studied HL -> can teach HL and SL      studied SL -> can teach SL only
// The tutors table keeps the full list ("IB Chemistry HL", "IB Chemistry SL"), so filtering and matching stay simple.
// Every name starts with the curriculum ("IB") so VCE, HSC and others can sit beside it later.

export const CURRICULUM = "IB";
export type Level = "SL" | "HL";
export type Course = { key: string; base: string; levels: Level[] };

const KNOWN_PREFIX = /^(IB|VCE|HSC|WACE|QCE|SACE|A[- ]?Level|AP)\b\s*/i;

/** "Chemistry" -> "IB Chemistry". Leaves names that already start with a curriculum alone. */
export function withCurriculum(name: string): string {
  const t = name.trim().replace(/\s+/g, " ");
  if (!t) return "";
  return KNOWN_PREFIX.test(t) ? t.replace(/^ib\b/i, "IB") : `${CURRICULUM} ${t}`;
}

/** The name without its curriculum word: "IB Chemistry" -> "Chemistry". */
export const stripCurriculum = (name: string) => name.trim().replace(KNOWN_PREFIX, "").trim();

/** A loose key so "IB Mathematics AA", "Maths AA" and "mathematics aa" all match. */
export function courseKey(base: string): string {
  return stripCurriculum(base)
    .toLowerCase()
    .replace(/\bmathematics\b/g, "maths")
    .replace(/[^a-z0-9]+/g, "");
}

/** "IB Chemistry HL" -> { curriculum:"IB", base:"Chemistry", level:"HL" }. Returns level "" when none is written. */
export function parseSubject(s: string): { curriculum: string; base: string; level: Level | "" } {
  let t = s.trim().replace(/\s+/g, " ");
  const m = KNOWN_PREFIX.exec(t);
  const curriculum = m ? m[1].replace(/[- ]/g, "").toLowerCase() === "alevel" ? "A Level" : m[1].toUpperCase() : CURRICULUM;
  if (m) t = t.slice(m[0].length);
  const l = /\s+(SL|HL)(?:\s*(?:\/|&|and)\s*(?:SL|HL))?$/i.exec(t);
  const level = l ? (l[1].toUpperCase() as Level) : "";
  if (l) t = t.slice(0, l.index);
  return { curriculum, base: t.trim(), level };
}

/**
 * The picker list, built from the subjects on the website.
 * "Mathematics" with tag "AA & AI" becomes Mathematics AA and Mathematics AI. Every course offers SL and HL,
 * except an ab initio only language, which is SL only.
 */
export function coursesFrom(subjects: { name: string; tag?: string }[]): Course[] {
  const out: Course[] = [];
  const add = (base: string, levels: Level[]) => {
    const key = courseKey(base);
    if (!base || out.some((c) => c.key === key)) return;
    out.push({ key, base, levels });
  };
  for (const s of subjects) {
    const name = stripCurriculum(s.name || "");
    if (!name) continue;
    const tag = s.tag || "";
    const abInitioOnly = /ab\s*initio/i.test(tag) && !/\bB\b/.test(tag) && !/\bSL\b|\bHL\b/.test(tag);
    const levels: Level[] = abInitioOnly ? ["SL"] : ["SL", "HL"];
    if (/^(maths?|mathematics)$/i.test(name)) {
      const word = name;
      const kinds = ["AA", "AI"].filter((k) => new RegExp(`\\b${k}\\b`, "i").test(tag));
      for (const k of kinds.length ? kinds : ["AA", "AI"]) add(`${word} ${k}`, levels);
    } else {
      add(name, levels);
    }
  }
  return out;
}

/** Studied level -> the levels they can teach. HL covers SL too. */
export const taughtLevels = (studied: Level): Level[] => (studied === "HL" ? ["HL", "SL"] : ["SL"]);

/** Turns the tutor's choices into the list saved on their profile. */
export function buildSubjects(picks: { base: string; level: Level }[], other: string[] = []): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (s: string) => { const k = s.toLowerCase(); if (s && !seen.has(k)) { seen.add(k); out.push(s); } };
  for (const p of picks) for (const l of taughtLevels(p.level)) push(`${withCurriculum(p.base)} ${l}`);
  for (const o of other) {
    const full = withCurriculum(o);
    const p = parseSubject(full);
    if (p.level === "HL") { push(`${p.curriculum} ${p.base} HL`); push(`${p.curriculum} ${p.base} SL`); } else push(full);
  }
  return out;
}

/** Reads a saved list back into the picker: highest level per course, plus anything that is not on the website list. */
export function picksFromSaved(saved: string[], courses: Course[]): { levels: Record<string, Level | "">; other: string[] } {
  const levels: Record<string, Level | ""> = {};
  const other: string[] = [];
  for (const s of saved) {
    const p = parseSubject(s);
    const c = courses.find((x) => x.key === courseKey(p.base));
    if (!c || !p.level) { other.push(withCurriculum(s)); continue; }
    const cur = levels[c.key];
    levels[c.key] = cur === "HL" || p.level === "HL" ? "HL" : "SL";
  }
  return { levels, other };
}

/** For showing on a profile: "IB Chemistry HL + SL" instead of two separate chips. */
export function condense(saved: string[]): string[] {
  const order: string[] = [];
  const map = new Map<string, { label: string; hl: boolean; sl: boolean }>();
  for (const s of saved) {
    const p = parseSubject(s);
    const k = p.curriculum + "|" + courseKey(p.base);
    if (!p.level) { const raw = withCurriculum(s); if (!map.has(raw)) { map.set(raw, { label: raw, hl: false, sl: false }); order.push(raw); } continue; }
    let e = map.get(k);
    if (!e) { e = { label: `${p.curriculum} ${p.base}`, hl: false, sl: false }; map.set(k, e); order.push(k); }
    if (p.level === "HL") e.hl = true; else e.sl = true;
  }
  return order.map((k) => {
    const e = map.get(k)!;
    return e.hl && e.sl ? `${e.label} HL + SL` : e.hl ? `${e.label} HL` : e.sl ? `${e.label} SL` : e.label;
  });
}

/** Does this tutor teach that subject (and level, when given)? Works on the saved list, old entries included. */
export function teachesCourse(saved: string[], subjectName: string, level?: Level | ""): boolean {
  const want = courseKey(subjectName);
  return saved.some((s) => {
    const p = parseSubject(s);
    const k = courseKey(p.base);
    const same = k === want || k.startsWith(want) || want.startsWith(k);
    if (!same) return false;
    if (!level) return true;
    return p.level === level;
  });
}

/** Scores. The IB total is out of 45 in quarter steps, the notional ATAR runs to 99.95 in 0.05 steps. Returns null when blank, NaN-safe. */
export function parseIb(raw: string): { value: number | null; error: string } {
  const t = raw.trim();
  if (!t) return { value: null, error: "" };
  const n = Number(t);
  if (!Number.isFinite(n) || n < 24 || n > 45 || Math.abs(n * 4 - Math.round(n * 4)) > 1e-9) return { value: null, error: "IB score must be from 24 to 45 (decimals like 44.75 are fine), or left blank." };
  return { value: n, error: "" };
}
export function parseAtar(raw: string): { value: number | null; error: string } {
  const t = raw.trim();
  if (!t) return { value: null, error: "" };
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0 || n > 99.95 || Math.abs(n * 20 - Math.round(n * 20)) > 1e-6) return { value: null, error: "Notional ATAR must be from 0 to 99.95 (for example 99.8), or left blank." };
  return { value: Math.round(n * 100) / 100, error: "" };
}
