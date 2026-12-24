export type BlockType = "heading" | "text" | "image" | "button" | "stat" | "card" | "space";
export type StudioBlock = {
  id: string; type: BlockType; title: string; text: string; url: string;
  width: number; align: "left" | "center" | "right";
  color: string; background: string; size: number; padding: number; radius: number;
  motion: "none" | "rise" | "fade"; hidden: boolean;
};
export type StudioLayout = { enabled: boolean; background: string; gap: number; blocks: StudioBlock[] };

export function newBlock(type: BlockType, id: string): StudioBlock {
  const titles: Record<BlockType, string> = { heading: "Your heading", text: "", image: "Image description", button: "Book a lesson", stat: "44.75", card: "Card title", space: "" };
  return { id, type, title: titles[type], text: type === "text" || type === "card" ? "Add your text here." : type === "stat" ? "IBAS score" : "", url: type === "button" ? "/tutors" : "", width: type === "card" || type === "stat" ? 4 : 12, align: "left", color: "#f3f5ff", background: type === "card" || type === "stat" ? "#14234a" : "transparent", size: type === "heading" ? 64 : type === "stat" ? 42 : 20, padding: 20, radius: 16, motion: "none", hidden: false };
}

const types: BlockType[] = ["heading", "text", "image", "button", "stat", "card", "space"];
const num = (v: unknown, fallback: number, min: number, max: number) => typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const color = (v: unknown, fallback: string) => typeof v === "string" && /^(#[0-9a-f]{6}|transparent)$/i.test(v) ? v : fallback;
const string = (v: unknown, fallback: string) => typeof v === "string" ? v.slice(0, 3000) : fallback;

export function normalizeStudio(raw: unknown): StudioLayout | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const blocks = Array.isArray(r.blocks) ? r.blocks.slice(0, 100).map((item, i) => {
    const b = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    const type = types.includes(b.type as BlockType) ? b.type as BlockType : "text";
    const d = newBlock(type, `block-${i}`);
    return { ...d, id: string(b.id, d.id), title: string(b.title, d.title), text: string(b.text, d.text), url: string(b.url, d.url),
      width: [3, 4, 6, 8, 12].includes(Number(b.width)) ? Number(b.width) : d.width,
      align: ["left", "center", "right"].includes(String(b.align)) ? b.align as StudioBlock["align"] : d.align,
      color: color(b.color, d.color), background: color(b.background, d.background),
      size: num(b.size, d.size, 10, 120), padding: num(b.padding, d.padding, 0, 120), radius: num(b.radius, d.radius, 0, 80),
      motion: ["none", "rise", "fade"].includes(String(b.motion)) ? b.motion as StudioBlock["motion"] : "none" as const, hidden: b.hidden === true };
  }) : [];
  return { enabled: r.enabled === true, background: color(r.background, "#050b1a"), gap: num(r.gap, 16, 0, 80), blocks };
}

export function starterStudio(c: { hero: { title: string; sub: string }; tutor: { heading: string; bio: string; photoUrl: string }; subjects: { name: string; text: string }[]; steps: { title: string; text: string }[]; prices: { name: string; price: string; sub: string }[]; faq: { q: string; a: string }[]; cta: { title: string; text: string } }): StudioLayout {
  const make = (type: BlockType, id: string, patch: Partial<StudioBlock>) => ({ ...newBlock(type, id), ...patch });
  return { enabled: false, background: "#050b1a", gap: 16, blocks: [
    make("heading", "hero", { title: c.hero.title }),
    make("text", "intro", { text: c.hero.sub }),
    make("button", "book", {}),
    make("heading", "subjects", { title: "IB subjects", size: 40 }),
    ...c.subjects.map((s, i) => make("card", `subject-${i}`, { title: s.name, text: s.text })),
    make("heading", "tutor", { title: c.tutor.heading, size: 40 }),
    make("image", "portrait", { title: "Ziad", url: c.tutor.photoUrl, width: 4 }),
    make("stat", "ibas", { title: "44.75", text: "IBAS score", width: 4 }),
    make("stat", "atar", { title: "99.8", text: "ATAR equivalent", width: 4 }),
    make("text", "bio", { text: c.tutor.bio }),
    make("heading", "steps", { title: "How you start", size: 40 }),
    ...c.steps.map((s, i) => make("card", `step-${i}`, { title: s.title, text: s.text })),
    make("heading", "pricing", { title: "Pricing", size: 40 }),
    ...c.prices.map((p, i) => make("card", `price-${i}`, { title: p.name + " · " + p.price, text: p.sub })),
    make("heading", "faq", { title: "Questions", size: 40 }),
    ...c.faq.map((f, i) => make("text", `faq-${i}`, { title: f.q, text: f.a })),
    make("heading", "contact", { title: c.cta.title, size: 40 }),
    make("text", "contact-text", { text: c.cta.text }),
    make("button", "contact-button", {}),
  ] };
}
