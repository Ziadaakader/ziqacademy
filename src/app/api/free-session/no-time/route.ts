import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { sendEmail } from "@/lib/notify";
import { alertEmail, confirmationEmail } from "@/lib/emailTemplates";
import { getContent } from "@/lib/content";
import { sigOk } from "@/lib/unfinished";

export const runtime = "nodejs";

// The student says none of the calendar times suit them. You get an alert to find a time, and they get the
// "your tutor will contact you" email. Only works for a request made in the last 2 hours, and only once.
export async function POST(req: Request) {
  let b: { email?: unknown; id?: unknown; sig?: unknown };
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase().slice(0, 200) : "";
  if (!email) return NextResponse.json({ error: "Missing email" }, { status: 400 });

  // A link from a reminder email carries a signed id, so it works on any day. Otherwise it must be a request from the last 2 hours.
  const id = typeof b.id === "string" ? b.id : "";
  const signed = !!id && typeof b.sig === "string" && sigOk(id, b.sig);
  const since = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  const q = db().from("free_requests").select("*").eq("email", email);
  const { data: rows, error: lookupError } = signed ? await q.eq("id", id).limit(1) : await q.gte("created_at", since).order("created_at", { ascending: false }).limit(1);
  if (lookupError) return NextResponse.json({ error: "Enquiry lookup failed" }, { status: 503 });
  const previous = rows?.[0];
  // Keep the existing neutral response for ineligible or already handled requests.
  if (!previous || previous.booked_start || previous.no_time) return NextResponse.json({ ok: true });

  const { data: row, error } = await db().from("free_requests").update({ no_time: true })
    .eq("id", previous.id).is("booked_start", null).or("no_time.is.null,no_time.eq.false").select("*").maybeSingle();
  if (error || !row?.id || row.id !== previous.id) {
    return NextResponse.json({ error: "Could not save the time request" }, { status: error ? 500 : 409 });
  }

  const info = { name: row.name, email, phone: row.phone, preferredTutor: row.preferred_tutor_name, subject: row.subject || "", year: row.year_level || "", who: row.who || "", message: row.message || "" };
  const owner = process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  if (owner) {
    const err = await sendEmail({ to: owner, replyTo: email, subject: `No time suited: ${row.name}. Please find them a time`, html: alertEmail({ ...info, noTime: true }) });
    if (err) console.error("No-time alert not sent:", err);
  }
  if (process.env.FROM_EMAIL) {
    const content = await getContent("published").catch(() => null);
    const err = await sendEmail({ to: email, replyTo: owner || undefined, subject: "Your free session request", html: confirmationEmail(info, content?.faq ?? []) });
    if (err) console.error("No-time confirmation not sent:", err);
  }
  return NextResponse.json({ ok: true });
}
