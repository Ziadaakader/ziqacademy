import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { currentTutorId } from "@/lib/tutorAuth";

export const runtime = "nodejs";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").replace(/\s+\n/g, "\n").trim().slice(0, max);
const back = (hash = "") => new NextResponse(null, { status: 303, headers: { Location: "/" + hash } });

// A tutor edits their own profile, turns availability on or off, or changes their picture.
export async function POST(req: Request) {
  const id = currentTutorId();
  if (!id) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const form = await req.formData();
  const action = String(form.get("action") ?? "save");

  if (action === "available") {
    await db().from("tutors").update({ visible: form.get("visible") === "1" }).eq("id", id);
    return back("#overview");
  }
  if (action === "remove-photo") {
    await db().from("tutors").update({ photo_url: null }).eq("id", id);
    return back("#profile");
  }

  const patch: Record<string, unknown> = {
    headline: clean(form.get("headline"), 140) || null,
    bio: clean(form.get("bio"), 1500) || null,
    school: clean(form.get("school"), 120) || null,
    areas: clean(form.get("areas"), 120) || null,
    offers_online: form.get("offers_online") === "on",
  };
  const picked = form.getAll("subjects").map((s) => clean(s, 60)).filter(Boolean);
  const extra = clean(form.get("other_subjects"), 200).split(",").map((s) => s.trim()).filter(Boolean);
  const subjects = Array.from(new Set([...picked, ...extra])).slice(0, 20);
  if (subjects.length) patch.subjects = subjects;

  const file = form.get("photo");
  if (file instanceof File && file.size > 0) {
    const ext = TYPES[file.type];
    if (!ext) return NextResponse.json({ error: "Use a JPG, PNG or WebP picture." }, { status: 400 });
    if (file.size > 4 * 1024 * 1024) return NextResponse.json({ error: "The picture must be under 4 MB." }, { status: 400 });
    const storage = db().storage;
    await storage.createBucket("site", { public: true });
    const path = `tutors/${id}-${Date.now()}.${ext}`;
    const { error } = await storage.from("site").upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
    if (error) return NextResponse.json({ error: "Could not upload the picture. Try again." }, { status: 500 });
    patch.photo_url = storage.from("site").getPublicUrl(path).data.publicUrl;
  }
  const { error } = await db().from("tutors").update(patch).eq("id", id);
  if (error) return NextResponse.json({ error: "Could not save. Try again." }, { status: 500 });
  return back("#profile");
}
