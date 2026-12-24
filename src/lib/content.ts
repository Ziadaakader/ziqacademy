import { db } from "@/lib/supabase";
import { DEFAULT_CONTENT, DEFAULT_PAGE, normalize, normalizePage, type PageDoc, type SiteContent } from "@/lib/cms";

// Server-only: reads and writes the site_content table. Types and rules live in cms.ts.
export * from "@/lib/cms";

export type Row = { draft: unknown; published: unknown };

export async function loadRow(key = "home"): Promise<Row | null> {
  try {
    const { data, error } = await db().from("site_content").select("draft, published").eq("key", key).maybeSingle();
    if (error) return null; // table missing or unreachable
    return data ?? { draft: null, published: null }; // table exists, nothing saved yet
  } catch {
    return null;
  }
}

export async function getContent(mode: "published" | "draft"): Promise<SiteContent> {
  const row = await loadRow("home");
  if (!row) return DEFAULT_CONTENT;
  const raw = mode === "draft" ? row.draft ?? row.published : row.published;
  return raw ? normalize(raw) : DEFAULT_CONTENT;
}

// An extra page. Returns null when the page has not been published (or, in draft mode, never created).
export async function getPage(slug: string, mode: "published" | "draft"): Promise<PageDoc | null> {
  const row = await loadRow("page:" + slug);
  if (!row) return null;
  const raw = mode === "draft" ? row.draft ?? row.published : row.published;
  return raw ? normalizePage(raw) : null;
}

export async function listPages(): Promise<{ slug: string; title: string; published: boolean; draftDiffers: boolean; updated_at: string }[]> {
  try {
    const { data, error } = await db().from("site_content").select("key, draft, published, updated_at").like("key", "page:%").order("updated_at", { ascending: false });
    if (error || !data) return [];
    return data.map((r) => {
      const d = r.draft ?? r.published;
      return {
        slug: String(r.key).slice(5),
        title: normalizePage(d ?? DEFAULT_PAGE).title,
        published: !!r.published,
        draftDiffers: JSON.stringify(r.draft ?? null) !== JSON.stringify(r.published ?? null),
        updated_at: r.updated_at,
      };
    });
  } catch {
    return [];
  }
}
