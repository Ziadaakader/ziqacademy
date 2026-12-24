import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { db } from "@/lib/supabase";
import { DEFAULT_CONTENT, DEFAULT_PAGE, PAGE_SLUG, RESERVED_SLUGS, normalize, normalizePage } from "@/lib/cms";
import { listPages, loadRow } from "@/lib/content";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 600_000;
const keyOk = (k: unknown): k is string => k === "home" || (typeof k === "string" && k.startsWith("page:") && PAGE_SLUG.test(k.slice(5)) && !RESERVED_SLUGS.includes(k.slice(5)));
const clean = (key: string, raw: unknown) => (key === "home" ? normalize(raw) : normalizePage(raw));

// Read a document (both its draft and what is live), or list the extra pages.
export async function GET(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const url = new URL(req.url);
  if (url.searchParams.get("list")) return NextResponse.json({ pages: await listPages() });
  const key = url.searchParams.get("key") ?? "home";
  if (!keyOk(key)) return NextResponse.json({ error: "Unknown page" }, { status: 400 });
  const row = await loadRow(key);
  if (!row) return NextResponse.json({ error: "missing-table" }, { status: 503 });
  const fallback = key === "home" ? DEFAULT_CONTENT : DEFAULT_PAGE;
  const published = row.published ? clean(key, row.published) : null;
  const draft = row.draft ? clean(key, row.draft) : published ?? fallback;
  return NextResponse.json({ key, draft, published, exists: row.draft != null || row.published != null });
}

// action: save (draft only), publish (draft becomes live), discard (draft reset to what is live),
//         create (a new page), delete (a page)
export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  let body: { action?: string; key?: string; content?: unknown; slug?: string; title?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const supabase = db();
  const now = new Date().toISOString();
  const fail = (message: string, status = 500) => NextResponse.json({ error: /site_content/.test(message) ? message + " Run supabase/site_content.sql in the Supabase SQL editor first." : message }, { status });

  if (body.action === "create") {
    const slug = String(body.slug ?? "");
    if (!PAGE_SLUG.test(slug) || RESERVED_SLUGS.includes(slug)) return fail("Use 1 to 40 letters, numbers or dashes, and not a reserved word.", 400);
    const exists = await loadRow("page:" + slug);
    if (exists && (exists.draft || exists.published)) return fail("A page with that address already exists.", 400);
    const doc = normalizePage({ ...DEFAULT_PAGE, title: String(body.title || "New page").slice(0, 120) });
    const { error } = await supabase.from("site_content").upsert({ key: "page:" + slug, draft: doc, published: null, updated_at: now });
    return error ? fail(error.message) : NextResponse.json({ ok: true, key: "page:" + slug });
  }

  const key = body.key ?? "home";
  if (!keyOk(key)) return fail("Unknown page", 400);

  if (body.action === "delete") {
    if (key === "home") return fail("The home page cannot be deleted.", 400);
    const { error } = await supabase.from("site_content").delete().eq("key", key);
    return error ? fail(error.message) : NextResponse.json({ ok: true });
  }

  const { data: existing } = await supabase.from("site_content").select("published").eq("key", key).maybeSingle();

  if (body.action === "discard") {
    const live = existing?.published ?? null;
    if (key !== "home" && live == null) return fail("This page has never been published, so there is nothing to go back to.", 400);
    const { error } = await supabase.from("site_content").upsert({ key, draft: live, published: live, updated_at: now });
    return error ? fail(error.message) : NextResponse.json({ ok: true });
  }

  if (body.action !== "save" && body.action !== "publish") return fail("Unknown action", 400);
  const content = clean(key, body.content);
  if (JSON.stringify(content).length > MAX_BYTES) return fail("This page is too large. Remove some images pasted as data or split it into two pages.", 400);
  const row = body.action === "publish" ? { key, draft: content, published: content, updated_at: now } : { key, draft: content, published: existing?.published ?? null, updated_at: now };
  const { error } = await supabase.from("site_content").upsert(row);
  return error ? fail(error.message) : NextResponse.json({ ok: true, content });
}
