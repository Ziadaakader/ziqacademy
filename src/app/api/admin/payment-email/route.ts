import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { sendEmail } from "@/lib/notify";
import { paymentEmail, reportEmail, reportSentEmail } from "@/lib/emailTemplates";
import { db } from "@/lib/supabase";
import { lookupPaymentLink, validPaymentLink } from "@/lib/paymentLink";

export const runtime = "nodejs";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// Admin only. action "lookup": read the product from Stripe. "preview": return the email's HTML. "send": email it.
export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  const action = str(b.action, 10);
  const rawLink = str(b.link, 500);
  const link = rawLink ? validPaymentLink(rawLink) : "";
  if (rawLink && !link) return NextResponse.json({ error: "That is not a Stripe link. It should start with https://buy.stripe.com/" }, { status: 400 });

  if (action === "lookup") {
    if (!link) return NextResponse.json({ error: "Paste a Stripe payment link first." }, { status: 400 });
    try { return NextResponse.json({ ok: true, info: await lookupPaymentLink(link) }); }
    catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Lookup failed" }, { status: 422 }); }
  }

  const pay = {
    title: str(b.title, 200), description: str(b.description, 400), amount: str(b.amount, 40),
    image: /^https:\/\//.test(str(b.image, 500)) ? str(b.image, 500) : "", link: link || "",
  };
  const name = str(b.name, 100), summary = str(b.summary, 4000), homework = str(b.homework, 2000), note = str(b.note, 1000);
  const rating = Math.min(5, Math.max(0, Math.round(Number(b.rating) || 0)));
  const minutes = Math.min(600, Math.max(0, Math.round(Number(b.minutes) || 0)));
  const dateIso = /^\d{4}-\d{2}-\d{2}$/.test(str(b.date, 10)) ? str(b.date, 10) : "";
  const tutor = str(b.tutor, 60) || "Ziad";
  const dateNice = dateIso ? new Date(dateIso + "T12:00:00").toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "";

  const isReport = !!summary;
  if (!isReport && !link) return NextResponse.json({ error: "Write the lesson summary, or paste a payment link, or both." }, { status: 400 });
  if (isReport && !rating) return NextResponse.json({ error: "Pick how the lesson went (1 to 5)." }, { status: 400 });
  const html = isReport
    ? reportEmail({ name, tutor, date: dateNice, minutes, rating, summary, homework, pay: link ? pay : undefined })
    : paymentEmail({ name, ...pay, link: link as string, note });
  if (action === "preview") return NextResponse.json({ ok: true, html });
  if (action !== "send") return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  // Either box can hold one address or several, separated by commas, semicolons or spaces.
  const recipients = Array.from(new Set([str(b.email, 400), str(b.email2, 400)].join(" ").toLowerCase().split(/[\s,;]+/).filter(Boolean))).slice(0, 5);
  if (!recipients.length || recipients.some((e) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))) return NextResponse.json({ error: "Enter a valid email address for the student or parent." }, { status: 400 });
  const owner = process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  const subject = isReport ? `Lesson report: ${name || "your lesson"}${dateNice ? `, ${dateNice}` : ""}` : pay.title ? `Your payment link: ${pay.title}` : "Your ZIQ Academy payment link";
  for (const [i, to] of recipients.entries()) {
    if (i > 0) await new Promise((r) => setTimeout(r, 700));
    const err = await sendEmail({ to, replyTo: owner || undefined, subject, html });
    if (err) return NextResponse.json({ error: `${i > 0 ? `Sent to ${recipients.slice(0, i).join(", ")}, but not to ${to}: ` : ""}${err}` }, { status: 502 });
  }
  let saved = true;
  if (isReport || link) {
    const { error } = await db().from("lesson_reports").insert({
      student_name: name || null, student_email: recipients[0], lesson_date: dateIso || null, minutes: minutes || null, rating,
      summary: summary || "(Payment link only)", homework: homework || null, payment_link: link || null, email_html: html, sent_to: recipients.join(", "),
      payment_title: pay.title || null, payment_amount: pay.amount || null,
    });
    if (error) { saved = false; console.error("Report not saved:", error.message); }
  }
  // A copy for you, so you know it went (this one is not sent to the student).
  let ownerNote = "";
  if (!owner) ownerNote = "No confirmation email for you: set NOTIFY_EMAIL in Vercel (your own email address) and redeploy.";
  if (owner) {
    const e2 = await sendEmail({
      to: owner,
      subject: `Report sent: ${name || recipients[0]}${dateNice ? `, ${dateNice}` : ""}`,
      html: isReport
        ? reportSentEmail({ name, to: recipients, date: dateNice, minutes, rating, summary, homework, hasPayment: !!link })
        : reportSentEmail({ name, to: recipients, date: "Payment link only", minutes: 0, rating: 0, summary: pay.title ? `Payment link for ${pay.title} ${pay.amount}` : "Payment link", homework: "", hasPayment: true }),
    });
    if (e2) { console.error("Owner confirmation not sent:", e2); ownerNote = `The report went to the student, but your confirmation to ${owner} failed: ${e2}`; }
  }
  return NextResponse.json({ ok: true, saved, ownerNote, owner: owner || "" });
}
