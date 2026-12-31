import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { db } from "@/lib/supabase";

export const runtime = "nodejs";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WWCC = /^[A-Za-z0-9\-\s]{5,20}$/;
const DEFAULT_RATE_CENTS = 5000; // placeholder; the admin sets the real rate when approving

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
  return (base || "tutor") + "-" + randomBytes(2).toString("hex");
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // Hidden field that real people never fill in. Pretend success so bots learn nothing.
  if (str(body.website, 200)) return NextResponse.json({ ok: true });

  const name = str(body.name, 80);
  const email = str(body.email, 200).toLowerCase();
  const school = str(body.school, 120);
  const bio = str(body.bio, 1000);
  const wwccNumber = str(body.wwccNumber, 20);
  const photoRaw = str(body.photoUrl, 400);
  const photoPrefix = `${(process.env.SUPABASE_URL || "").replace(/\/+$/, "")}/storage/v1/object/public/site/tutors/`;
  const photoUrl = photoRaw && process.env.SUPABASE_URL && photoRaw.startsWith(photoPrefix) && !/[\s"'<>]/.test(photoRaw) ? photoRaw : "";
  const ibRaw = str(body.ibScore, 3);
  const subjects = str(body.subjects, 400)
    .split(",")
    .map((s) => s.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 8);

  if (!name || !EMAIL.test(email)) {
    return NextResponse.json({ error: "Enter your name and a valid email." }, { status: 400 });
  }
  if (subjects.length === 0) {
    return NextResponse.json({ error: "List at least one subject you can tutor." }, { status: 400 });
  }
  if (bio.length < 40) {
    return NextResponse.json({ error: "Write a short bio of at least a couple of sentences." }, { status: 400 });
  }
  if (!WWCC.test(wwccNumber)) {
    return NextResponse.json({ error: "Enter your Working with Children Check card number." }, { status: 400 });
  }
  if (body.agree !== true) {
    return NextResponse.json({ error: "Please agree to the privacy policy." }, { status: 400 });
  }

  let ibScore: number | null = null;
  if (ibRaw) {
    const n = Number(ibRaw);
    if (!Number.isFinite(n) || n < 24 || n > 45 || Math.abs(n * 4 - Math.round(n * 4)) > 1e-9) {
      return NextResponse.json({ error: "IB score must be from 24 to 45 (decimals like 44.75 are fine), or left blank." }, { status: 400 });
    }
    ibScore = n;
  }

  // Basic flood limit: no more than 10 applications an hour across the whole site.
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await db().from("tutors").select("id", { count: "exact", head: true }).gte("created_at", since);
  if ((count ?? 0) >= 10) {
    return NextResponse.json({ error: "Too many applications right now. Please try again later." }, { status: 429 });
  }

  const { data: existing } = await db().from("tutor_private").select("tutor_id").eq("email", email).maybeSingle();
  if (existing) {
    return NextResponse.json({ error: "An application with this email already exists." }, { status: 409 });
  }

  let tutorId: string | null = null;
  for (let attempt = 0; attempt < 3 && !tutorId; attempt++) {
    const { data, error } = await db()
      .from("tutors")
      .insert({
        slug: slugify(name),
        name,
        school: school || null,
        ib_score: ibScore,
        subjects,
        bio,
        rate_cents_per_hour: DEFAULT_RATE_CENTS,
        ...(photoUrl ? { photo_url: photoUrl } : {}),
        wwcc_status: "pending",
        visible: false,
      })
      .select("id")
      .single();
    if (data) tutorId = data.id;
    else if (error?.code !== "23505") break; // only retry when the slug was already taken
  }
  if (!tutorId) return NextResponse.json({ error: "Could not save your application." }, { status: 500 });

  const { error: privateError } = await db()
    .from("tutor_private")
    .insert({ tutor_id: tutorId, email, wwcc_number: wwccNumber });
  if (privateError) {
    await db().from("tutors").delete().eq("id", tutorId);
    return NextResponse.json({ error: "Could not save your application." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
