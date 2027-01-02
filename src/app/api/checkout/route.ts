import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { stripe, siteUrl } from "@/lib/stripe";
import { priceFor, dollars } from "@/lib/format";
import { esc, sendEmail } from "@/lib/notify";
import { formAlertEmail } from "@/lib/emailTemplates";

export const runtime = "nodejs";

const MINUTES = [30, 60, 90];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  let body: { tutorId?: unknown; minutes?: unknown; name?: unknown; email?: unknown; subject?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const tutorId = typeof body.tutorId === "string" ? body.tutorId : "";
  const minutes = typeof body.minutes === "number" ? body.minutes : 0;
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
  const email = typeof body.email === "string" ? body.email.trim().slice(0, 200) : "";

  if (!tutorId || !MINUTES.includes(minutes) || !name || !EMAIL.test(email)) {
    return NextResponse.json({ error: "Check the name, email and lesson length." }, { status: 400 });
  }

  // The price always comes from the database, never from the browser.
  const { data: tutor } = await db()
    .from("tutors")
    .select("id, name, rate_cents_per_hour, subjects")
    .eq("id", tutorId)
    .eq("visible", true)
    .eq("wwcc_status", "verified")
    .maybeSingle();

  if (!tutor) return NextResponse.json({ error: "Tutor not available." }, { status: 404 });

  // The subject must be one this tutor actually teaches (a tutor who studied SL cannot be booked for HL).
  const offered = ((tutor as { subjects?: string[] }).subjects ?? []) as string[];
  const askedSubject = typeof body.subject === "string" ? body.subject.trim().slice(0, 80) : "";
  if (offered.length && !offered.includes(askedSubject)) {
    return NextResponse.json({ error: "Choose a subject and level this tutor teaches." }, { status: 400 });
  }
  const subject = askedSubject;

  const amount = priceFor(tutor.rate_cents_per_hour, minutes);

  const { data: booking, error: bookingError } = await db()
    .from("bookings")
    .insert({ tutor_id: tutor.id, student_name: name, student_email: email, minutes, amount_cents: amount })
    .select("id")
    .single();

  if (bookingError || !booking) {
    return NextResponse.json({ error: "Could not create the booking." }, { status: 500 });
  }

  // You hear about every form that is sent. This one says the family is on the payment page, not that they have paid.
  const owner = process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  if (owner) {
    const err = await sendEmail({
      to: owner,
      replyTo: email,
      subject: `Booking form sent: ${name} with ${tutor.name} (not paid yet)`,
      html: formAlertEmail({
        title: "Booking form received",
        intro: `<b>${esc(name)}</b> chose a lesson with <b>${esc(tutor.name)}</b> and is being sent to the Stripe payment page. This is not a payment yet. You get the usual email when Stripe confirms it.`,
        panel: "The booking",
        rows: [["Student", esc(name)], ["Email", esc(email)], ["Tutor", esc(tutor.name)], ["Subject", esc(subject)], ["Length", `${minutes} minutes`], ["Price", dollars(amount)]],
        replyTo: email,
        preheader: `${name} started a booking with ${tutor.name}.`,
      }),
    });
    if (err) console.error("Booking form alert not sent:", err);
  }

  try {
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      customer_email: email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "aud",
            unit_amount: amount,
            product_data: { name: `${minutes}-minute ${subject || "IB tutoring"} lesson with ${tutor.name}` },
          },
        },
      ],
      metadata: { booking_id: booking.id, subject },
      success_url: `${siteUrl()}/book/success`,
      cancel_url: `${siteUrl()}/`,
    });

    await db().from("bookings").update({ stripe_session_id: session.id }).eq("id", booking.id);
    return NextResponse.json({ url: session.url });
  } catch {
    await db().from("bookings").update({ status: "cancelled" }).eq("id", booking.id);
    return NextResponse.json({ error: "Could not start checkout." }, { status: 502 });
  }
}
