import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { isAdmin } from "@/lib/admin";

export const runtime = "nodejs";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

// Admin: set, replace or remove a tutor's profile picture.
export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const form = await req.formData();
  const tutorId = String(form.get("tutorId") ?? "");
  if (!tutorId) return NextResponse.json({ error: "Missing tutor" }, { status: 400 });
  const back = NextResponse.redirect(new URL("/admin#tutors", req.url), 303);

  if (form.get("remove")) {
    await db().from("tutors").update({ photo_url: null }).eq("id", tutorId);
    return back;
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No picture received" }, { status: 400 });
  const ext = TYPES[file.type];
  if (!ext) return NextResponse.json({ error: "Use a JPG, PNG or WebP picture" }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) return NextResponse.json({ error: "The picture must be under 4 MB" }, { status: 400 });

  const storage = db().storage;
  await storage.createBucket("site", { public: true });
  const path = `tutors/${tutorId}-${Date.now()}.${ext}`;
  const { error } = await storage.from("site").upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const url = storage.from("site").getPublicUrl(path).data.publicUrl;
  const { error: upErr } = await db().from("tutors").update({ photo_url: url }).eq("id", tutorId);
  if (upErr) return NextResponse.json({ error: "Run supabase/tutor_photo.sql in Supabase first, then try again." }, { status: 500 });
  return back;
}
