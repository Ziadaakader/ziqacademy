import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { db } from "@/lib/supabase";

export const runtime = "nodejs";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

// Lets someone applying to be a tutor upload a profile picture before they send the form.
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No picture received." }, { status: 400 });
  const ext = TYPES[file.type];
  if (!ext) return NextResponse.json({ error: "Use a JPG, PNG or WebP picture." }, { status: 400 });
  if (file.size > 3 * 1024 * 1024) return NextResponse.json({ error: "The picture must be under 3 MB." }, { status: 400 });

  const storage = db().storage;
  await storage.createBucket("site", { public: true }); // ignore the error if it already exists
  const path = `tutors/${Date.now()}-${randomBytes(4).toString("hex")}.${ext}`;
  const { error } = await storage.from("site").upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
  if (error) return NextResponse.json({ error: "Could not upload the picture. Try again." }, { status: 500 });
  return NextResponse.json({ url: storage.from("site").getPublicUrl(path).data.publicUrl });
}
