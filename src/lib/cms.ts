// The content model for the whole website. Pure code: no server or database imports,
// so the live site, the builder and the API all share the same rules.

// ---------- small helpers ----------
export const uid = (p = "b") => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
const str = (v: unknown, d: string, max = 5000) => (typeof v === "string" ? v.slice(0, max) : d);
const num = (v: unknown, d: number, min: number, max: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
};
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
const pick = <T extends string>(v: unknown, opts: readonly T[], d: T): T => (opts.includes(v as T) ? (v as T) : d);

const COLOR_RE = /^(#[0-9a-fA-F]{3,8}|transparent|rgba?\([\d\s.,%/]+\))$/;
export const clr = (v: unknown, d: string) => (typeof v === "string" && (v === "" || COLOR_RE.test(v.trim())) ? v.trim() : d);
// Links must be the site's own paths, anchors, web links, email or phone.
export const safeHref = (v: unknown, d = "") => (typeof v === "string" && /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i.test(v.trim()) ? v.trim().slice(0, 500) : v === "" ? "" : d);
export const safeSrc = (v: unknown, d = "") => (typeof v === "string" && /^(\/(?!\/)|https?:\/\/|data:image\/(png|jpe?g|webp|gif);base64,)/i.test(v.trim()) ? v.trim().slice(0, 600_000) : v === "" ? "" : d);
export const safeAnchor = (v: unknown) => (typeof v === "string" ? v.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40) : "");
export const slugify = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

// 44.75 -> "44.75", 44 -> "44", 99.80 -> "99.8", null -> "??"
export const fmtNum = (n: number | null | undefined, dp = 2) => (n == null || !Number.isFinite(n) ? "??" : String(parseFloat(n.toFixed(dp))));

export const hexToRgb = (hex: string, d: [number, number, number] = [0, 0, 0]): [number, number, number] => {
  let h = (hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (!/^[0-9a-fA-F]{6,8}$/.test(h)) return d;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};

// ---------- blocks ----------
export const BLOCK_TYPES = ["hero", "heading", "text", "image", "button", "cards", "stats", "faq", "cta", "video", "spacer", "divider", "html", "canvas"] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

export type Item = { title: string; text: string; tag: string; image: string; href: string };

export type CEl = {
  id: string; kind: "text" | "image" | "shape" | "button";
  x: number; y: number; w: number; h: number; rot: number; op: number;
  text: string; src: string; href: string;
  fs: number; fw: number; color: string; bg: string; align: "left" | "center" | "right"; font: "display" | "body";
  ls: number; lh: number; radius: number; bw: number; bc: string; shadow: boolean;
  shape: "rect" | "ellipse"; fit: "cover" | "contain"; anim: "none" | "rise" | "fade" | "zoom";
  hidden: boolean; locked: boolean; name: string;
};

export type Style = {
  bg: string; color: string; bgImage: string; overlay: number;
  padY: number; width: "narrow" | "normal" | "wide" | "full"; panel: boolean; radius: number;
  align: "left" | "center" | "right"; anim: "none" | "rise" | "fade" | "zoom" | "blur" | "slide";
  hide: "none" | "mobile" | "desktop"; anchor: string;
};

// Every block keeps its settings in one loose bag; each type reads the keys it needs.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type P = Record<string, any>;
export type Block = { id: string; type: BlockType; style: Style; p: P };

export const DEFAULT_STYLE: Style = {
  bg: "", color: "", bgImage: "", overlay: 0, padY: 72, width: "normal", panel: false, radius: 24,
  align: "left", anim: "rise", hide: "none", anchor: "",
};

const ITEM: Item = { title: "", text: "", tag: "", image: "", href: "" };
const item = (title: string, text = "", tag = "", extra: Partial<Item> = {}): Item => ({ ...ITEM, title, text, tag, ...extra });

export const TYPE_INFO: Record<BlockType, { label: string; hint: string }> = {
  hero: { label: "Hero", hint: "Big opening: headline, text, two buttons" },
  heading: { label: "Heading", hint: "A title on its own" },
  text: { label: "Text", hint: "Paragraphs, bullets, links" },
  image: { label: "Image", hint: "A photo, optionally a link" },
  button: { label: "Button", hint: "One button" },
  cards: { label: "Cards", hint: "Cards, pricing or numbered steps" },
  stats: { label: "Numbers", hint: "Big numbers with labels" },
  faq: { label: "Questions", hint: "Open and close answers" },
  cta: { label: "Call to action", hint: "Banner with a button" },
  video: { label: "Video", hint: "YouTube, Vimeo or an MP4 link" },
  spacer: { label: "Space", hint: "Empty gap" },
  divider: { label: "Line", hint: "A thin dividing line" },
  html: { label: "Custom HTML", hint: "Paste your own code" },
  canvas: { label: "Free canvas", hint: "Drag text, images and shapes anywhere" },
};

export function newCEl(kind: CEl["kind"], patch: Partial<CEl> = {}): CEl {
  const base: CEl = {
    id: uid("e"), kind, x: 80, y: 80, w: 400, h: 120, rot: 0, op: 1, text: "", src: "", href: "",
    fs: 40, fw: 600, color: "#eaf0ff", bg: "", align: "left", font: "display", ls: 0, lh: 1.1, radius: 0, bw: 0, bc: "#93a8ff",
    shadow: false, shape: "rect", fit: "cover", anim: "none", hidden: false, locked: false, name: "",
  };
  if (kind === "text") Object.assign(base, { text: "Double-click to edit", h: 90 });
  if (kind === "image") Object.assign(base, { w: 360, h: 270, radius: 16 });
  if (kind === "shape") Object.assign(base, { w: 240, h: 240, bg: "#4a66ff", radius: 24 });
  if (kind === "button") Object.assign(base, { text: "Book a lesson", href: "/tutors", w: 260, h: 64, fs: 20, fw: 600, bg: "#ffd84d", color: "#14213d", radius: 999, align: "center", font: "body" });
  return { ...base, ...patch };
}

export function newBlock(type: BlockType, id = uid()): Block {
  const style: Style = { ...DEFAULT_STYLE };
  let p: P = {};
  switch (type) {
    case "hero":
      p = { eyebrow: "IB tutoring · Year 11 and 12", title: "A headline that says what you do", text: "One or two lines that explain it.", btn1Label: "Book a free session", btn1Href: "/book/free", btn2Label: "How it works", btn2Href: "#how", image: "", size: 0 };
      style.padY = 96; break;
    case "heading": p = { text: "A new heading", level: 2, size: 0 }; style.padY = 28; break;
    case "text": p = { text: "Write something here.\n\nA blank line starts a new paragraph. Use **bold**, *italic* and [links](/tutors).", size: 0 }; style.padY = 20; style.width = "narrow"; break;
    case "image": p = { src: "", alt: "", href: "", ratio: "auto", fit: "cover", caption: "", maxW: 0 }; style.padY = 32; break;
    case "button": p = { label: "Book a free session", href: "/book/free", variant: "light", size: 17 }; style.padY = 24; break;
    case "cards":
      p = { heading: "Three things to know", intro: "", cols: 3, variant: "card", items: [item("First point", "A short description.", "Tag"), item("Second point", "A short description.", "Tag"), item("Third point", "A short description.", "Tag")] }; break;
    case "stats": p = { heading: "", items: [item("44.75", "IB score"), item("99.8", "ATAR equivalent"), item("45", "Hours taught")] }; style.padY = 56; break;
    case "faq": p = { heading: "Questions", items: [item("A question?", "The answer."), item("Another question?", "Another answer.")] }; style.width = "narrow"; style.anchor = ""; break;
    case "cta": p = { title: "Book a free trial lesson", text: "Tell me your subject and year level and I will reply with times.", btn1Label: "Find a tutor", btn1Href: "/tutors", btn2Label: "", btn2Href: "" }; style.bg = "#1738c9"; style.panel = true; style.align = "center"; style.padY = 64; break;
    case "video": p = { url: "", ratio: "16/9", caption: "" }; style.width = "normal"; style.padY = 32; break;
    case "spacer": p = { height: 60 }; style.padY = 0; style.anim = "none"; break;
    case "divider": p = {}; style.padY = 24; style.anim = "none"; break;
    case "html": p = { html: "<p>Your own HTML goes here.</p>" }; style.padY = 32; break;
    case "canvas":
      p = {
        h: 640, mobile: "stack",
        els: [
          newCEl("shape", { x: 700, y: 90, w: 400, h: 400, bg: "#1738c9", radius: 400, shape: "ellipse", name: "Circle" }),
          newCEl("text", { x: 80, y: 150, w: 700, h: 200, text: "Design anything here", fs: 88, lh: 1, name: "Headline" }),
          newCEl("text", { x: 84, y: 380, w: 520, h: 90, text: "Drag, resize and rotate. Double-click text to edit it.", fs: 26, fw: 400, font: "body", color: "#9fadcf", lh: 1.4, name: "Subtitle" }),
          newCEl("button", { x: 84, y: 500, name: "Button" }),
        ],
      };
      style.padY = 24; style.width = "normal"; style.anim = "none"; break;
  }
  return { id, type, style, p };
}

// ---------- normalising (cleans anything stored or received) ----------
function normItems(v: unknown, d: Item[]): Item[] {
  if (!Array.isArray(v)) return d;
  return v.slice(0, 40).map((x) => {
    const r = (x ?? {}) as Record<string, unknown>;
    return { title: str(r.title, "", 300), text: str(r.text, "", 3000), tag: str(r.tag, "", 120), image: safeSrc(r.image), href: safeHref(r.href) };
  });
}

function normCEl(x: unknown, i: number): CEl {
  const r = (x ?? {}) as Record<string, unknown>;
  const kind = pick(r.kind, ["text", "image", "shape", "button"] as const, "text");
  const d = newCEl(kind, { id: "e" + i });
  return {
    id: str(r.id, d.id, 24).replace(/[^a-zA-Z0-9_-]/g, "") || d.id, kind,
    x: num(r.x, d.x, -2000, 4000), y: num(r.y, d.y, -2000, 6000), w: num(r.w, d.w, 4, 4000), h: num(r.h, d.h, 4, 4000),
    rot: num(r.rot, 0, -360, 360), op: num(r.op, 1, 0, 1),
    text: str(r.text, d.text, 3000), src: safeSrc(r.src), href: safeHref(r.href),
    fs: num(r.fs, d.fs, 4, 600), fw: num(r.fw, d.fw, 100, 900), color: clr(r.color, d.color), bg: clr(r.bg, d.bg),
    align: pick(r.align, ["left", "center", "right"] as const, d.align), font: pick(r.font, ["display", "body"] as const, d.font),
    ls: num(r.ls, 0, -10, 40), lh: num(r.lh, d.lh, 0.6, 3), radius: num(r.radius, d.radius, 0, 1000), bw: num(r.bw, 0, 0, 40), bc: clr(r.bc, d.bc),
    shadow: bool(r.shadow, false), shape: pick(r.shape, ["rect", "ellipse"] as const, "rect"), fit: pick(r.fit, ["cover", "contain"] as const, "cover"),
    anim: pick(r.anim, ["none", "rise", "fade", "zoom"] as const, "none"), hidden: bool(r.hidden, false), locked: bool(r.locked, false), name: str(r.name, "", 60),
  };
}

export function normBlock(raw: unknown, i: number): Block {
  const r = (raw ?? {}) as Record<string, unknown>;
  const type = pick(r.type, BLOCK_TYPES, "text");
  const d = newBlock(type, "b" + i);
  const s = (r.style ?? {}) as Record<string, unknown>;
  const p = (r.p ?? {}) as Record<string, unknown>;
  const style: Style = {
    bg: clr(s.bg, d.style.bg), color: clr(s.color, d.style.color), bgImage: safeSrc(s.bgImage), overlay: num(s.overlay, d.style.overlay, 0, 90),
    padY: num(s.padY, d.style.padY, 0, 320), width: pick(s.width, ["narrow", "normal", "wide", "full"] as const, d.style.width),
    panel: bool(s.panel, d.style.panel), radius: num(s.radius, d.style.radius, 0, 100),
    align: pick(s.align, ["left", "center", "right"] as const, d.style.align),
    anim: pick(s.anim, ["none", "rise", "fade", "zoom", "blur", "slide"] as const, d.style.anim),
    hide: pick(s.hide, ["none", "mobile", "desktop"] as const, "none"), anchor: safeAnchor(s.anchor),
  };
  const out: P = {};
  for (const k of Object.keys(d.p)) {
    const def = d.p[k];
    if (k === "items") out.items = normItems(p.items, def as Item[]);
    else if (k === "els") out.els = Array.isArray(p.els) ? p.els.slice(0, 150).map(normCEl) : def;
    else if (typeof def === "number") out[k] = num(p[k], def, -10000, 100000);
    else if (/href$/i.test(k) || k === "url") out[k] = safeHref(p[k], def as string);
    else if (k === "image" || k === "src") out[k] = safeSrc(p[k], def as string);
    else if (k === "html") out[k] = str(p[k], def as string, 30000).replace(/<\s*script[\s\S]*?<\s*\/\s*script\s*>/gi, "").replace(/javascript:/gi, "");
    else out[k] = str(p[k], def as string);
  }
  if (type === "cards") { out.cols = num(p.cols, 3, 1, 4); out.variant = pick(p.variant, ["card", "price", "step", "photo", "plain"] as const, "card"); }
  if (type === "heading") out.level = num(p.level, 2, 1, 3);
  if (type === "image") { out.ratio = pick(p.ratio, ["auto", "16/9", "4/3", "1/1", "3/4"] as const, "auto"); out.fit = pick(p.fit, ["cover", "contain"] as const, "cover"); out.maxW = num(p.maxW, 0, 0, 2000); }
  if (type === "button") { out.variant = pick(p.variant, ["solid", "ghost", "light"] as const, "light"); out.size = num(p.size, 17, 12, 40); }
  if (type === "video") out.ratio = pick(p.ratio, ["16/9", "4/3", "1/1", "9/16"] as const, "16/9");
  if (type === "spacer") out.height = num(p.height, 60, 0, 600);
  if (type === "canvas") { out.h = num(p.h, 640, 120, 3000); out.mobile = pick(p.mobile, ["stack", "scale"] as const, "stack"); }
  const id = str(r.id, d.id, 24).replace(/[^a-zA-Z0-9_-]/g, "") || d.id;
  return { id, type, style, p: out };
}

export function normBlocks(v: unknown, fallback: Block[]): Block[] {
  if (!Array.isArray(v)) return fallback;
  const seen = new Set<string>();
  return v.slice(0, 80).map((b, i) => normBlock(b, i)).map((b) => {
    if (seen.has(b.id)) b.id = uid();
    seen.add(b.id);
    return b;
  });
}

// ---------- the home page document ----------
export type NavItem = { label: string; href: string; arrow: boolean };
export type Theme = { bg: string; blue: string; accent: string; paper: string };
export type Cap = { t: string; s: string; left: boolean };

export type SiteContent = {
  site: { title: string; description: string; footer: string };
  nav: NavItem[];
  theme: Theme;
  storyOn: boolean;
  results: { ibas: number | null; atar: number | null };
  labels: { ib: string; atar: string };
  hero: { eyebrow: string; title: string; sub: string; note: string; cta1Label: string; cta1Href: string; cta2Label: string; cue: string };
  caps: Cap[]; // scenes 1 to 4
  subjectsIntro: string;
  subjectsVersion: number; // 2 once Physics has been offered, so deleting it later sticks
  subjects: { tag: string; name: string; text: string }[];
  tutor: { heading: string; bio: string; school: string; photoUrl: string; chips: string[] };
  steps: { title: string; text: string }[];
  pricingIntro: string;
  prices: { name: string; price: string; sub: string }[];
  cta: { title: string; text: string };
  faq: { q: string; a: string }[]; // the questions in the chat at the bottom right (Cmd+K)
  endnote: string;
  blocks: Block[];
};

export const DEFAULT_NAV: NavItem[] = [
  { label: "Subjects", href: "/#subjects", arrow: false },
  { label: "Your tutor", href: "/#tutor", arrow: false },
  { label: "How it works", href: "/#how", arrow: false },
  { label: "Pricing", href: "/#pricing", arrow: false },
  { label: "Contact", href: "/#contact", arrow: false },
  { label: "Become a tutor", href: "/apply", arrow: false },
  { label: "Find a tutor", href: "/tutors", arrow: true },
];

export const DEFAULT_THEME: Theme = { bg: "#050b1a", blue: "#1738c9", accent: "#ffd84d", paper: "#f4f6ff" };

export const DEFAULT_CAPS: Cap[] = [
  { t: "Most students aren't stuck on the topic. They're stuck on one {scatter|step}.", s: "One line that doesn't follow from the one before it. Everything after that feels hard.", left: true },
  { t: "We find the exact step.", s: "Before anything else, we work out where it stopped making sense.", left: false },
  { t: "Then we {line|rebuild} it, out loud.", s: "You explain each line. I only ask questions.", left: true },
  { t: "Explore the subjects.", s: "Pick a subject to see what we cover.", left: false },
];

export const DEFAULT_FAQ: Item[] = [
  item("Do you teach online?", "Yes, anywhere in Australia over Zoom or Google Meet."),
  item("Where are in-person lessons?", "In Melbourne's northern suburbs."),
  item("Which year levels do you teach?", "IB Year 11 and Year 12 students, across the most commonly sought after IB subjects."),
  item("What if I need to cancel a lesson?", "Let us know at least 24 hours before the lesson."),
  item("Are you checked to work with young people?", "Yes! All our tutors are required to obtain a Working with Children Check."),
];

export function faqBlock(items: Item[] = DEFAULT_FAQ): Block {
  const b = newBlock("faq", "faq");
  b.p.items = items;
  b.style.anchor = "faq";
  return b;
}

export const DEFAULT_CONTENT: SiteContent = {
  site: { title: "ZIQ Academy | IB tutoring for Year 11 and 12", description: "One-on-one IB tutoring for Year 11 and 12 students across Australia.", footer: "IB tutoring for Year 11 and 12, Australia-wide" },
  nav: DEFAULT_NAV,
  theme: DEFAULT_THEME,
  storyOn: true,
  results: { ibas: 44.75, atar: 99.8 },
  labels: { ib: "IB score", atar: "Notional ATAR" },
  hero: {
    eyebrow: "IB tutoring · Year 11 and 12 · Australia-wide",
    title: "Stuck on one step? We start there.",
    sub: "One-on-one IB tutoring from a recent IB graduate. Each session finds the point where a topic stops making sense, rebuilds it, and ends with you solving the next question yourself.",
    note: "Online anywhere in Australia, or in person in Melbourne's northern suburbs.",
    cta1Label: "Book a free session", cta1Href: "/book/free", cta2Label: "Meet your tutor", cue: "Scroll. Hold the circle.",
  },
  caps: DEFAULT_CAPS,
  subjectsIntro: "Explore the subjects available for IB tutoring.",
  subjectsVersion: 2,
  subjects: [
    { tag: "HL", name: "English A: Language and Literature", text: "Textual analysis, comparative essays, the individual oral and exam preparation." },
    { tag: "AA · AI", name: "Mathematics", text: "Analysis and Approaches and Applications and Interpretation, with problem-solving and exam practice." },
    { tag: "SEHS", name: "Sports, Exercise and Health Science", text: "Exercise physiology, biomechanics, sports psychology and assessment preparation." },
    { tag: "SL · HL", name: "Physics", text: "Mechanics, waves, electricity and magnetism, thermal physics, fields, and the internal assessment, at both SL and HL." },
    { tag: "SL", name: "Biology", text: "Cell biology, genetics, ecology, human physiology, and the internal assessment." },
    { tag: "HL", name: "Chemistry", text: "Stoichiometry, kinetics, equilibrium, organic chemistry, and the internal assessment." },
    { tag: "SL", name: "Business Management", text: "Unit content, key concepts, extended responses, and the internal assessment." },
    { tag: "B HL · ab initio", name: "Arabic", text: "Language skills, textual understanding and exam preparation for Arabic B and ab initio." },
    { tag: "ab initio", name: "French", text: "Beginner language skills, vocabulary, writing and oral practice." },
  ],
  tutor: {
    heading: "Hi, I'm Ziad.",
    bio: "I'm a graduate of Australian International Academy, an IB school, where I studied the subjects I now teach. The most important thing in a tutoring session is a safe place to learn. I answer every question, including the simple ones, because a solid foundation is what makes the hard questions easier.",
    school: "Australian International Academy",
    photoUrl: "/ziad.webp",
    chips: ["English A: Language and Literature HL", "Mathematics AA SL", "Biology SL", "Chemistry HL", "Business Management SL", "Arabic B HL"],
  },
  steps: [
    { title: "Free trial lesson", text: "A 30-minute session. No payment details and no commitment." },
    { title: "Map the syllabus", text: "We go through the subject guide together and mark which topics are solid and which need work." },
    { title: "Weekly lessons", text: "A regular time each week. You explain your working out loud as you go." },
    { title: "Past papers", text: "Timed practice, then a walk through each answer using the markscheme's wording." },
  ],
  pricingIntro: "Pay per lesson. No joining fee and no lock-in.",
  prices: [
    { name: "Free trial", price: "$0", sub: "30 minutes, any IB subject above" },
    { name: "Online lesson", price: "$45", sub: "per hour, Zoom or Google Meet" },
    { name: "In person", price: "$69", sub: "per hour, northern Melbourne" },
  ],
  cta: { title: "Book a free trial lesson", text: "Fill in a short form. Your tutor will contact you with times." },
  endnote: "It’s {time} in Melbourne. That’s the end of the story. Got a question? Press ⌘K.",
  faq: DEFAULT_FAQ.map((f) => ({ q: f.title, a: f.text })),
  blocks: [],
};

type R = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const arr = <T,>(v: unknown, d: T[], f: (x: R, i: number) => T, max = 30): T[] => (Array.isArray(v) ? v.slice(0, max).map((x, i) => f((x ?? {}) as R, i)) : d);

// Merge saved content over the defaults, so a missing or broken field never breaks the page.
export function normalize(raw: unknown): SiteContent {
  const r = (raw ?? {}) as R;
  const D = DEFAULT_CONTENT;
  const legacySubjects = Array.isArray(r.subjects) && r.subjects.some((x: R) => x?.name === "Arabic Ab/B");
  const legacyChips = Array.isArray(r.tutor?.chips) && r.tutor.chips.some((x: unknown) => typeof x === "string" && /Arabic (Ab\/B|AB\/B)/i.test(x));

  // Captions: new array form, or the older keyed form
  const caps: Cap[] = D.caps.map((dc, k) => {
    const x = (Array.isArray(r.caps) ? r.caps[k] : r.storyCaptions?.[String(k + 1)]) as R | undefined;
    return x && typeof x === "object" ? { t: str(x.t, dc.t, 500), s: str(x.s, dc.s, 1000), left: bool(x.left, dc.left) } : dc;
  });

  // Blocks: keep what was saved. Older documents only had a list of questions, so turn those into a Questions block.
  // The FAQ now lives in the chat. An old FAQ section on the page is turned into chat questions.
  let blocks: Block[] = Array.isArray(r.blocks) ? normBlocks(r.blocks, D.blocks) : D.blocks;
  const oldFaq = blocks.filter((b) => b.type === "faq" && b.style.anchor === "faq");
  blocks = blocks.filter((b) => !oldFaq.includes(b));
  const faqRaw: unknown = Array.isArray(r.faq) ? r.faq : oldFaq.length ? oldFaq[0].p.items?.map((i: Item) => ({ q: i.title, a: i.text })) : undefined;
  const faq = Array.isArray(faqRaw)
    ? faqRaw.slice(0, 30).map((f: R) => ({ q: str(f?.q, "", 200), a: str(f?.a, "", 1200) })).filter((f) => f.q)
    : D.faq;

  const res = r.results;
  const nav = Array.isArray(r.nav)
    ? r.nav.slice(0, 12).map((n: R) => ({ label: str(n?.label, "", 40), href: safeHref(n?.href, "/"), arrow: bool(n?.arrow, false) })).filter((n: NavItem) => n.label && n.href !== "/#faq")
    : D.nav;
  const th = (r.theme ?? {}) as R;

  return {
    site: { title: str(r.site?.title, D.site.title, 120), description: str(r.site?.description, D.site.description, 300), footer: str(r.site?.footer, D.site.footer, 200) },
    nav,
    theme: { bg: clr(th.bg, D.theme.bg) || D.theme.bg, blue: clr(th.blue, D.theme.blue) || D.theme.blue, accent: clr(th.accent, D.theme.accent) || D.theme.accent, paper: clr(th.paper, D.theme.paper) || D.theme.paper },
    storyOn: bool(r.storyOn, true),
    results: res && typeof res === "object"
      ? {
          ibas: typeof res.ibas === "number" && res.ibas >= 0 && res.ibas <= 45 ? res.ibas : null,
          atar: typeof res.atar === "number" && res.atar >= 0 && res.atar <= 99.95 ? res.atar : null,
        }
      : D.results,
    labels: { ib: str(r.labels?.ib, D.labels.ib, 40), atar: ((v) => (/^atar equiv/i.test(v) ? D.labels.atar : v))(str(r.labels?.atar, D.labels.atar, 40)) },
    hero: {
      eyebrow: str(r.hero?.eyebrow, D.hero.eyebrow, 200), title: str(r.hero?.title, D.hero.title, 300), sub: str(r.hero?.sub, D.hero.sub, 800), note: str(r.hero?.note, D.hero.note, 300),
      cta1Label: str(r.hero?.cta1Label, D.hero.cta1Label, 60), cta1Href: ((h) => (/free/i.test(str(r.hero?.cta1Label, "", 60)) && (h === "/tutors" || h === "/#contact") ? D.hero.cta1Href : h))(safeHref(r.hero?.cta1Href, D.hero.cta1Href) || D.hero.cta1Href),
      cta2Label: str(r.hero?.cta2Label, D.hero.cta2Label, 60), cue: str(r.hero?.cue, D.hero.cue, 80),
    },
    caps,
    subjectsIntro: str(r.subjectsIntro, D.subjectsIntro, 500),
    subjectsVersion: 2,
    subjects: ((list) => (r.subjectsVersion !== 2 && Array.isArray(r.subjects) && !legacySubjects && !list.some((x) => /physics/i.test(x.name)) ? [...list, D.subjects.find((x) => /physics/i.test(x.name))!].slice(0, 10) : list))(
      legacySubjects ? D.subjects : arr(r.subjects, D.subjects, (x) => ({ tag: str(x.tag, "", 60), name: str(x.name, "", 120), text: str(x.text, "", 600) }), 10),
    ),
    tutor: {
      heading: str(r.tutor?.heading, D.tutor.heading, 200),
      bio: str(r.tutor?.bio, D.tutor.bio, 2000),
      school: str(r.tutor?.school, D.tutor.school, 200),
      photoUrl: safeSrc(r.tutor?.photoUrl, D.tutor.photoUrl) || D.tutor.photoUrl,
      chips: legacyChips || (Array.isArray(r.tutor?.chips) && r.tutor.chips.includes("Mathematics AA · AI") && r.tutor.chips.includes("SEHS")) ? D.tutor.chips : Array.isArray(r.tutor?.chips) ? r.tutor.chips.map((c: unknown) => str(c, "", 80)).slice(0, 20) : D.tutor.chips,
    },
    steps: arr(r.steps, D.steps, (x) => ({ title: str(x.title, "", 120), text: str(x.text, "", 600) }), 6),
    pricingIntro: str(r.pricingIntro, D.pricingIntro, 300),
    prices: arr(r.prices, D.prices, (x) => ({ name: str(x.name, "", 80), price: str(x.price, "", 20), sub: str(x.sub, "", 200) }), 4),
    cta: { title: str(r.cta?.title, D.cta.title, 200), text: str(r.cta?.text, D.cta.text, 600) },
    endnote: str(r.endnote, D.endnote, 300),
    faq,
    blocks,
  };
}

// ---------- extra pages (/p/their-slug) ----------
export type PageDoc = { title: string; description: string; blocks: Block[] };
export const DEFAULT_PAGE: PageDoc = { title: "New page", description: "", blocks: [newBlock("hero", "hero"), newBlock("text", "intro")] };
export function normalizePage(raw: unknown): PageDoc {
  const r = (raw ?? {}) as R;
  return { title: str(r.title, DEFAULT_PAGE.title, 120), description: str(r.description, "", 300), blocks: normBlocks(r.blocks, []) };
}

export type Doc = SiteContent | PageDoc;
export const isHome = (d: Doc): d is SiteContent => "hero" in d;
export const PAGE_SLUG = /^[a-z0-9-]{1,40}$/;
export const RESERVED_SLUGS = ["admin", "api", "tutors", "apply", "book", "privacy", "p", "preview"];

// Which in-page anchors a nav link may point to, and which story scene shows each.
export const STORY_ANCHORS: Record<string, { scene: number; f: number }> = {
  subjects: { scene: 4, f: 0.5 },
  tutor: { scene: 5, f: 0.14 },
  how: { scene: 6, f: 0.14 },
  pricing: { scene: 7, f: 0.55 },
  contact: { scene: 8, f: 0.75 },
};
export const SCENE_ANCHOR: Record<number, string> = { 4: "subjects", 5: "tutor", 6: "how", 7: "pricing", 8: "contact" };
