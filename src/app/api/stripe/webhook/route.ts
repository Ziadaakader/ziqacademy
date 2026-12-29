import { NextResponse } from "next/server";
import Stripe from "stripe";
import { db } from "@/lib/supabase";
import { stripe } from "@/lib/stripe";
import { sendEmail } from "@/lib/notify";
import { paidEmail } from "@/lib/emailTemplates";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature");
  if (!secret || !signature) return NextResponse.json({ error: "Not configured" }, { status: 400 });

  const raw = await req.text(); // Stripe needs the exact raw body to check the signature.

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(raw, signature, secret);
  } catch {
    return NextResponse.json({ error: "Bad signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const bookingId = session.metadata?.booking_id;
    if (bookingId && session.payment_status === "paid") {
      await db()
        .from("bookings")
        .update({ status: "paid", paid_at: new Date().toISOString() })
        .eq("id", bookingId)
        .eq("stripe_session_id", session.id);
    }
  }

  // Someone paid through a Payment Link you emailed (a lesson report or payment link): mark it paid and tell you.
  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.payment_link && session.payment_status === "paid") {
      try { await markReportPaid(session); } catch (e) { console.error("Could not mark report paid:", e); }
    }
  }

  return NextResponse.json({ received: true });
}


type Row = { id: string; student_name: string | null; student_email: string; payment_link: string | null; payment_title: string | null };

async function markReportPaid(session: Stripe.Checkout.Session) {
  const linkId = typeof session.payment_link === "string" ? session.payment_link : session.payment_link?.id;
  if (!linkId) return;
  const payerEmail = (session.customer_details?.email || session.customer_email || "").toLowerCase();
  const norm = (u: string | null) => (u || "").replace(/\/+$/, "");

  // 1) match by the link's web address (needs the Stripe key to be allowed to read Payment Links)
  let row: Row | null = null;
  try {
    const pl = await stripe().paymentLinks.retrieve(linkId);
    const { data } = await db().from("lesson_reports").select("*").is("paid_at", null).order("created_at", { ascending: false }).limit(50);
    const same = ((data ?? []) as Row[]).filter((r) => norm(r.payment_link) === norm(pl.url));
    // several unpaid reports can share one link (same product, different students): prefer the one for this payer
    row = same.find((r) => (r.student_email || "").toLowerCase() === payerEmail) ?? same[0] ?? null;
  } catch { /* fall through to the email match */ }

  // 2) otherwise match by the payer's email address
  if (!row && payerEmail) {
    const { data } = await db().from("lesson_reports").select("*").is("paid_at", null).not("payment_link", "is", null).ilike("student_email", payerEmail).order("created_at", { ascending: false }).limit(1);
    row = ((data ?? [])[0] as Row | undefined) ?? null;
  }
  if (!row) return;

  const amount = session.amount_total != null ? new Intl.NumberFormat("en-AU", { style: "currency", currency: (session.currency || "aud").toUpperCase() }).format(session.amount_total / 100) : "";
  await db().from("lesson_reports").update({ paid_at: new Date().toISOString(), paid_amount: amount || null, paid_by: payerEmail || null }).eq("id", row.id);

  const owner = process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  if (owner) {
    const err = await sendEmail({
      to: owner,
      subject: `Paid: ${row.student_name || row.student_email}${amount ? `, ${amount}` : ""}`,
      html: paidEmail({ name: row.student_name || row.student_email, amount, title: row.payment_title || "", payer: payerEmail }),
    });
    if (err) console.error("Paid alert not sent:", err);
  }
}
