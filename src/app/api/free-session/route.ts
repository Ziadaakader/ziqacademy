import { isTutorId, trialPreference, type TrialPreference } from "@/lib/trial";
import { selections } from "@/lib/subjectmatch";
import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { sendEmail } from "@/lib/notify";
import { alertEmail, confirmationEmail } from "@/lib/emailTemplates";
import { getContent } from "@/lib/content";

export const runtime = "nodejs";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }

  if (!b || typeof b !== "object" || Array.isArray(b)) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  // Hidden field that real people never fill in. Bots do.
  if (s(b.website, 100)) return NextResponse.json({ ok: true });

  const name = s(b.name, 100);
  const email = s(b.email, 200).toLowerCase();
  const phone = s(b.phone, 30);
  if (b.subjects !== undefined && b.subject !== undefined) {
    return NextResponse.json({ error: "Send one subject selection." }, { status: 400 });
  }
  const input = b.subjects !== undefined ? b.subjects :
    b.subject === undefined || b.subject === "" ? [] : typeof b.subject === "string" ? [b.subject] : null;
  const selected = selections(input);
  if (!selected) return NextResponse.json({ error: "Choose a recognised subject and level." }, { status: 400 });
  const subject = selected.join(", ");
  const year = s(b.year, 20);
  const who = s(b.who, 20);
  const message = s(b.message, 1000);

  const digits = phone.replace(/\D/g, "");
  if (!name) return NextResponse.json({ error: "Enter your name." }, { status: 400 });
  if (!EMAIL.test(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  if (!/^[\d\s()+-]+$/.test(phone) || digits.length < 8 || digits.length > 15) {
    return NextResponse.json({ error: "Enter a valid phone number." }, { status: 400 });
  }

  // Treat browser and URL values as requests only. Fetch the name and eligibility afresh.
  let preference: TrialPreference | null = null;
  if (b.tutorId !== undefined) {
    if (!isTutorId(b.tutorId) || selected.length !== 1) {
      return NextResponse.json({ error: "Choose a tutor and one subject, or submit a general enquiry." }, { status: 400 });
    }
    const { data: tutor, error } = await db().from("tutors")
      .select("id, name, visible, wwcc_status, subjects")
      .eq("id", b.tutorId).eq("visible", true).eq("wwcc_status", "verified").maybeSingle();
    if (error) return NextResponse.json({ error: "Could not check tutor availability." }, { status: 503 });
    preference = trialPreference(tutor, b.tutorId, subject);
    if (!preference) {
      return NextResponse.json({ error: "This tutor is unavailable for that subject. Choose another tutor or submit a general enquiry." }, { status: 409 });
    }
  }

  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data: dup, error: lookupError } = await db().from("free_requests").select("id")
    .eq("email", email).gte("created_at", since).order("created_at", { ascending: false }).limit(1);
  if (lookupError || !Array.isArray(dup)) {
    return NextResponse.json({ error: "Could not check your previous request. Please retry." }, { status: 503 });
  }
  const previous = dup[0]?.id;
  const fields = {
    name, phone, subject: subject || null, year_level: year || null, who: who || null, message: message || null,
    preferred_tutor_id: preference?.id ?? null, preferred_tutor_name: preference?.name ?? null,
  };
  // Return the affected ID, including for edits. A concurrent deletion must not trigger email.
  const write = previous
    ? db().from("free_requests").update(fields).eq("id", previous).eq("email", email)
    : db().from("free_requests").insert({ ...fields, email });
  const { data: saved, error: writeError } = await write.select("id").maybeSingle();
  if (writeError || typeof saved?.id !== "string" || !saved.id || (previous && saved.id !== previous)) {
    const conflict = writeError?.code === "23505" || (previous && !writeError);
    return NextResponse.json({ error: "Could not save your request. Please try again." }, { status: conflict ? 409 : 500 });
  }
  const info = { name, email, phone, subject, year, who, message, preferredTutor: preference?.name };
  const owner = process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL;

  if (owner) {
    const err = await sendEmail({
      to: owner,
      replyTo: email,
      subject: previous ? "Updated free session request" : "New free session request",
      html: alertEmail({ ...info, scheduling: !!process.env.NEXT_PUBLIC_CALCOM_LINK }),
    });
    if (err) console.error("Free session alert not sent:", err);
  } else {
    console.error("Free session alert not sent: NOTIFY_EMAIL is not set");
  }
  if (previous || process.env.NEXT_PUBLIC_CALCOM_LINK) return NextResponse.json({ ok: true });
  // The student gets a confirmation only once you have set FROM_EMAIL to an address on your own verified domain.
  if (process.env.FROM_EMAIL) {
    const content = await getContent("published").catch(() => null);
    const err = await sendEmail({
      to: email,
      replyTo: owner || undefined,
      subject: "Your free session request",
      html: confirmationEmail(info, content?.faq ?? []),
    });
    if (err) console.error("Confirmation email not sent:", err);
  }
  return NextResponse.json({ ok: true });
}
