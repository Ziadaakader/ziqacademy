import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { currentTutorId } from "@/lib/tutorAuth";
import { buildSubjects, parseAtar, parseIb } from "@/lib/levels";
import { sendEmail } from "@/lib/notify";
import { scoreRequestAlertEmail } from "@/lib/emailTemplates";

export const runtime = "nodejs";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").replace(/\s+\n/g, "\n").trim().slice(0, max);
// Back to the portal, with a short key the page turns into a message ("saved", "scores"...).
const back = (hash = "", msg = "") => new NextResponse(null, { status: 303, headers: { Location: "/" + (msg ? `?m=${encodeURIComponent(msg)}` : "") + hash } });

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
  // Subjects: the highest level they studied per subject (HL also covers SL), plus anything else they typed.
  const picks = form.getAll("lvl").map((v) => String(v).split("|")).filter((p) => p.length === 2 && (p[1] === "SL" || p[1] === "HL")).map((p) => ({ base: clean(p[0], 60), level: p[1] as "SL" | "HL" })).filter((p) => p.base).slice(0, 30);
  const other = clean(form.get("other_subjects"), 200).split(/[,;]/).map((x) => x.trim()).filter(Boolean).slice(0, 10);
  const subjects = buildSubjects(picks, other).slice(0, 40);
  if (subjects.length) patch.subjects = subjects;

  // Scores are not saved straight away. A change becomes a request that ZIQ approves.
  const ib = parseIb(clean(form.get("ib_score"), 6));
  const atar = parseAtar(clean(form.get("atar"), 6));
  if (ib.error || atar.error) return back("#profile", ib.error ? "badib" : "badatar");

  const file = form.get("photo");
  if (file instanceof File && file.size > 0) {
    const ext = TYPES[file.type];
    if (!ext) return back("#profile", "badphoto");
    if (file.size > 4 * 1024 * 1024) return back("#profile", "bigphoto");
    const storage = db().storage;
    await storage.createBucket("site", { public: true });
    const path = `tutors/${id}-${Date.now()}.${ext}`;
    const { error } = await storage.from("site").upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
    if (error) return back("#profile", "uploadfail");
    patch.photo_url = storage.from("site").getPublicUrl(path).data.publicUrl;
  }
  const { error } = await db().from("tutors").update(patch).eq("id", id);
  if (error) return back("#profile", "savefail");

  let msg = "saved";
  try {
    const { data: cur } = await db().from("tutors").select("name, ib_score, atar_equivalent").eq("id", id).maybeSingle();
    const c = cur as { name: string; ib_score: number | null; atar_equivalent: number | null } | null;
    if (c) {
      const same = (a: number | null, b: number | null) => (a == null && b == null) || (a != null && b != null && Math.abs(Number(a) - Number(b)) < 1e-9);
      // Forms remember the last request, so asking again for the numbers already on the profile is not a change.
      const { data: pend } = await db().from("tutor_score_requests").select("id, ib_score, atar").eq("tutor_id", id).eq("status", "pending");
      const open = (pend ?? []) as { id: string; ib_score: number | null; atar: number | null }[];
      const openIds = open.map((r) => r.id);
      if (same(ib.value, c.ib_score) && same(atar.value, c.atar_equivalent)) {
        if (openIds.length) await db().from("tutor_score_requests").delete().in("id", openIds);
      } else if (open.some((r) => same(r.ib_score, ib.value) && same(r.atar, atar.value))) {
        // Already waiting for approval with these exact numbers (the form shows them), so do not email again.
      } else {
        if (openIds.length) await db().from("tutor_score_requests").delete().in("id", openIds);
        const { error: qErr } = await db().from("tutor_score_requests").insert({ tutor_id: id, ib_score: ib.value, atar: atar.value });
        if (qErr) {
          console.error("score request not saved:", qErr.message);
          msg = "scorefail";
        } else {
          msg = "scores";
          const owner = process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL;
          const { data: priv } = await db().from("tutor_private").select("email").eq("tutor_id", id).maybeSingle();
          if (owner) {
            const e = await sendEmail({
              to: owner,
              replyTo: (priv as { email?: string } | null)?.email || undefined,
              subject: `Score change to approve: ${c.name}`,
              html: scoreRequestAlertEmail({ name: c.name, email: (priv as { email?: string } | null)?.email || "", ibOld: c.ib_score, ibNew: ib.value, atarOld: c.atar_equivalent, atarNew: atar.value }),
            });
            if (e) console.error("Score request alert not sent:", e);
          }
        }
      }
    }
  } catch (e) {
    console.error("score request failed", e);
    msg = "scorefail";
  }
  return back("#profile", msg);
}
