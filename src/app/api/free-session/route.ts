import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { sendEmail, esc } from "@/lib/notify";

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
  const subject = s(b.subject, 120);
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
  if (dup && dup.length) return NextResponse.json({ ok: true });

  const { error } = await db().from("free_requests").insert({
    name, email, phone, subject: subject || null, year_level: year || null, who: who || null, message: message || null,
  });
  if (error) return NextResponse.json({ error: "Could not save your request. Please try again." }, { status: 500 });

  // Email alerts are optional and never block the booking.
  const owner = process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  if (owner) {
    const err = await sendEmail({
      to: owner,
      replyTo: email,
      subject: `New free session request: ${name}`,
      html: `<p><b>${esc(name)}</b> asked for a free session.</p>
        <p>Email: ${esc(email)}<br>Phone: ${esc(phone)}<br>Who: ${esc(who || "-")}<br>Subject: ${esc(subject || "-")}<br>Year: ${esc(year || "-")}</p>
        <p>${esc(message || "")}</p><p>Open /admin to mark it as contacted.</p>`,
    });
    if (err) console.error("Free session alert not sent:", err);
  } else {
    console.error("Free session alert not sent: NOTIFY_EMAIL is not set");
  }
  // The student gets a confirmation only once you have set FROM_EMAIL to an address on your own verified domain.
  if (process.env.FROM_EMAIL) {
    await sendEmail({
      to: email,
      subject: "Your free session request",
      html: `<p>Hi ${esc(name)},</p><p>Thanks for asking for a free session. Your tutor will contact you with times for the session.</p><p>ZIQ Academy</p>`,
    });
  }
  return NextResponse.json({ ok: true });
}
