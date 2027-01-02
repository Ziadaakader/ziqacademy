import { notice } from "@/lib/notify";
import { ibLabel, selections } from "@/lib/subjectmatch";
import { scoreValue } from "@/lib/scores";
import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { currentTutor } from "@/lib/tutorAuth";

export const runtime = "nodejs";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").replace(/\s+\n/g, "\n").trim().slice(0, max);
const back = (hash = "") => new NextResponse(null, { status: 303, headers: { Location: "/portal" + hash } });

// A tutor edits their own profile, turns availability on or off, or changes their picture.
export async function POST(req: Request) {
  const tutor = await currentTutor();
  if (!tutor) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const id = tutor.id;
  const form = await req.formData();
  const action = String(form.get("action") ?? "save");

  const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
  if (action === "available" || action === "remove-photo") {
    const available = action === "available";
    const update = available ? { visible: form.get("visible") === "1" } : { photo_url: null };
    let query = db().from("tutors").update(update).eq("id", id);
    if (available) query = query.eq("wwcc_status", "verified");
    const { error } = await query.select("id").single();
    if (error) return fail("Unable to update this profile.", 409);
    await notice("Tutor profile updated", tutor.name + (available ? " changed availability." : " removed their photo."));
    return back(available ? "#overview" : "#profile");
  }
  if (action === "scores" || action === "subjects") {
    const change: Record<string, unknown> = { tutor_id: id, kind: action };
    if (action === "scores") {
      if (!form.has("ib") || !form.has("atar")) return fail("Missing score fields.");
      const ib = scoreValue(form.get("ib"));
      const atar = scoreValue(form.get("atar"), true);
      if (ib === undefined || atar === undefined) return fail("Check IB score and ATAR.");
      if (ib === tutor.ib_score && atar === tutor.atar_equivalent) return fail("No score changes.");
      Object.assign(change, { ib_score: ib, atar_equivalent: atar });
    } else {
      const other = String(form.get("other_subjects") || "").split(",").map(x => x.trim()).filter(Boolean);
      const subjects = selections([...form.getAll("subjects"), ...other]);
      if (!subjects?.length) return fail("Use recognised IB subjects with SL or HL and AA or AI for maths. Contact ZIQ about missing subjects.");
      if (subjects.slice().sort().join() === tutor.subjects.map(ibLabel).sort().join()) return fail("No subject changes.");
      change.subjects = subjects;
    }
    const { error } = await db().from("tutor_changes").insert(change);
    if (error) return fail("Unable to submit. Check for an existing pending request.", 409);
    await notice(action === "scores" ? "Tutor score change requested" : "Tutor subject change requested",
      tutor.name + " requested a change. Review it in Admin → Tutors.");
    return back("#profile");
  }
  if (action !== "save") return fail("Unknown action.");

  const patch: Record<string, unknown> = {
    headline: clean(form.get("headline"), 140) || null,
    bio: clean(form.get("bio"), 1500) || null,
    school: clean(form.get("school"), 120) || null,
    areas: clean(form.get("areas"), 120) || null,
    offers_online: form.get("offers_online") === "on",
  };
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
  await notice("Tutor profile updated", tutor.name + " saved their profile.");
  return back("#profile");
}
