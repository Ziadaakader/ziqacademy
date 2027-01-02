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

  // Hidden field that real people never fill in. Bots do.
  if (s(b.website, 100)) return NextResponse.json({ ok: true });

  const name = s(b.name, 100);
  const email = s(b.email, 200).toLowerCase();
  const phone = s(b.phone, 30);
  const selected = selections(b.subjects ?? (typeof b.subject === "string" && b.subject ? b.subject.split(", ") : []));
  if (!selected) return NextResponse.json({ error: "Choose a valid subject and level." }, { status: 400 });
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

  // The same person pressing the button twice should not make two requests.
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data: dup } = await db().from("free_requests").select("id").eq("email", email).gte("created_at", since).limit(1);
  if (dup && dup.length) {
    // Same person sending the form again (for example to fix the subject). Keep their latest answers, not the first ones.
    const { error } = await db().from("free_requests").update({
      name, phone, subject: subject || null, year_level: year || null, who: who || null, message: message || null,
    }).eq("id", (dup[0] as { id: string }).id);
    if (error) return NextResponse.json({ error: "Could not update your request." }, { status: 500 });
  } else {
    const { error } = await db().from("free_requests").insert({
      name, email, phone, subject: subject || null, year_level: year || null, who: who || null, message: message || null,
    });
    if (error) return NextResponse.json({ error: "Could not save your request. Please try again." }, { status: 500 });

  }
  // Email alerts are optional and never block the booking. The wording lives in src/lib/emailTemplates.ts.
  const info = { name, email, phone, subject, year, who, message };
  const owner = process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL;

  if (owner) {
    const err = await sendEmail({
      to: owner,
      replyTo: email,
      subject: dup?.length ? "Updated free session request" : "New free session request",
      html: alertEmail({ ...info, scheduling: !!process.env.NEXT_PUBLIC_CALCOM_LINK }),
    });
    if (err) console.error("Free session alert not sent:", err);
  } else {
    console.error("Free session alert not sent: NOTIFY_EMAIL is not set");
  }
  if (dup?.length || process.env.NEXT_PUBLIC_CALCOM_LINK) return NextResponse.json({ ok: true });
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
