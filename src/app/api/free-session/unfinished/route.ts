import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { alertOwner, type FreeRow } from "@/lib/unfinished";

export const runtime = "nodejs";
export const maxDuration = 20;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// The form calls this when someone closes the page after step 1. We wait a few seconds so a booking that is just
// coming through from Cal.com is not mistaken for a drop-off, then email you if they still have no time.
export async function POST(req: Request) {
  let b: { email?: unknown };
  try { b = await req.json(); } catch { return NextResponse.json({ ok: true }); }
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase().slice(0, 200) : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ ok: true });

  const latest = async () => {
    const since = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
    const { data } = await db().from("free_requests").select("*").eq("email", email).gte("created_at", since).order("created_at", { ascending: false }).limit(1);
    return ((data ?? [])[0] as FreeRow | undefined) ?? null;
  };
  const open = (r: FreeRow | null): r is FreeRow => !!r && !r.booked_start && !r.no_time && !r.unfinished_alerted_at;

  if (!open(await latest())) return NextResponse.json({ ok: true });
  await sleep(9000);
  const row = await latest();
  if (!open(row)) return NextResponse.json({ ok: true });

  const { data: saved, error } = await db().from("free_requests").update({ unfinished_alerted_at: new Date().toISOString() })
    .eq("id", row.id).is("booked_start", null).is("unfinished_alerted_at", null)
    .or("no_time.is.null,no_time.eq.false").select("*").maybeSingle();
  if (error || saved?.id !== row.id) return NextResponse.json({ error: "Enquiry changed" }, { status: error ? 500 : 409 });
  const err = await alertOwner(saved as FreeRow);
  if (err) console.error("Unfinished alert not sent:", err);
  return NextResponse.json({ ok: true });
}
