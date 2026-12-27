import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { sendEmail } from "@/lib/notify";
import { alertEmail, confirmationEmail } from "@/lib/emailTemplates";
import { getContent } from "@/lib/content";

export const runtime = "nodejs";

// The student says none of the calendar times suit them. You get an alert to find a time, and they get the
// "your tutor will contact you" email. Only works for a request made in the last 2 hours, and only once.
export async function POST(req: Request) {
  let b: { email?: unknown };
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase().slice(0, 200) : "";
  if (!email) return NextResponse.json({ error: "Missing email" }, { status: 400 });

  const since = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  const { data: rows } = await db().from("free_requests").select("*").eq("email", email).gte("created_at", since).order("created_at", { ascending: false }).limit(1);
  const row = rows && (rows[0] as { id: string; name: string; phone: string; subject: string | null; year_level: string | null; who: string | null; message: string | null; booked_start: string | null; no_time: boolean | null } | undefined);
  if (!row || row.booked_start || row.no_time) return NextResponse.json({ ok: true });

  await db().from("free_requests").update({ no_time: true }).eq("id", row.id);

  const info = { name: row.name, email, phone: row.phone, subject: row.subject || "", year: row.year_level || "", who: row.who || "", message: row.message || "" };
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
