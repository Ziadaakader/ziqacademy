// Automatic matches need a known course, not just two identical free-text labels.
// Retain unfamiliar historical labels for review without inferring a qualification.
const courses = [
  "Maths AA", "Maths AI", "Biology", "Chemistry", "Physics", "SEHS", "Computer Science",
  "Design Technology", "Environmental Systems and Societies", "ESS", "Business Management",
  "Economics", "Geography", "Global Politics", "History", "Philosophy", "Psychology",
  "Social and Cultural Anthropology", "World Religions", "Digital Society", "ITGS",
  "Information Technology in a Global Society", "Dance", "Film", "Music", "Theatre",
  "Visual Arts", "Literature and Performance", "Language and Literature", "Literature",
  "Theory of Knowledge", "Latin", "Classical Greek", "World Arts and Cultures",
];
const languages = [
  "English", "Arabic", "French", "German", "Spanish", "Italian", "Chinese", "Mandarin",
  "Mandarin Chinese", "Japanese", "Korean", "Indonesian", "Vietnamese", "Hindi", "Urdu",
  "Thai", "Hebrew", "Russian", "Portuguese", "Dutch", "Greek", "Modern Greek", "Turkish",
  "Swedish", "Norwegian", "Danish", "Finnish", "Polish", "Malay", "Tamil", "Bengali",
  "Persian", "Swahili", "Hungarian", "Czech", "Romanian", "Ukrainian", "Serbian",
  "Croatian", "Bosnian", "Filipino", "Afrikaans", "Welsh", "Catalan", "Slovene",
];
const known = new Map<string, string>();
for (const name of courses) known.set(name.toLowerCase(), name);
for (const language of languages) {
  for (const suffix of ["", " A", " B", " ab initio", " A: Literature", " A: Language and Literature",
    " Language and Literature", " Literature"]) {
    const name = language + suffix;
    known.set(name.toLowerCase(), name);
  }
}

function courseName(raw: string) {
  const name = raw.trim().replace(/\s+/g, " ").replace(/^(IB\s+)+/i, "");
  // Match the entire name. Bare tracks, composite tracks and malformed separators stay unknown.
  const maths = /^math(?:s|ematics)?(?:\s+|\s*[:–-]\s*)(aa|ai|analysis (?:and|&) approaches|applications (?:and|&) interpretation)$/i.exec(name);
  if (maths) return /^aa$|^analysis /i.test(maths[1]) ? "Maths AA" : "Maths AI";
  if (/^sports?,? exercise and health sciences?$/i.test(name)) return "SEHS";
  const key = name.toLowerCase().replace(/ a:?\s+(language and literature|literature)$/, " a: $1");
  return known.get(key) ?? name;
}

export function ibLabel(raw: string) {
  const text = raw.trim();
  const level = /\s+(sl|hl)$/i.exec(text);
  return "IB " + courseName(level ? text.slice(0, level.index) : text) +
    (level ? " " + level[1].toUpperCase() : "");
}

export function subjectOptions(names: string[]) {
  const bases = new Set<string>(["IB Maths AA", "IB Maths AI"]);
  for (const name of names.filter(Boolean)) {
    const base = ibLabel(name).replace(/ (SL|HL)$/, "");
    if (qualified(base + " SL")) bases.add(base);
  }
  return Array.from(bases).flatMap(base => [base + " SL", base + " HL"]);
}

export function qualified(raw: string): string | null {
  if (typeof raw !== "string" || raw.length > 180) return null;
  const label = ibLabel(raw);
  if (!/ (SL|HL)$/.test(label)) return null;
  return known.has(label.slice(3, -3).toLowerCase()) ? label : null;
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
  return !!label && bookable(studied).includes(label);
}
