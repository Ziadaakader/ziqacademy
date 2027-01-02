import { qualified, teachesSubject } from "@/lib/subjectmatch";
import { notice } from "@/lib/notify";
import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { stripe, siteUrl } from "@/lib/stripe";
import { priceFor } from "@/lib/format";

export const runtime = "nodejs";

const MINUTES = [30, 60, 90];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  let body: { subject?: unknown; tutorId?: unknown; minutes?: unknown; name?: unknown; email?: unknown };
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
    .select("id, name, subjects, rate_cents_per_hour")
    .eq("id", tutorId)
    .eq("visible", true)
    .eq("wwcc_status", "verified")
    .maybeSingle();

  if (!tutor) return NextResponse.json({ error: "Tutor not available." }, { status: 404 });

  const subject = typeof body.subject === "string" && qualified(body.subject);
  if (!subject || !teachesSubject(tutor.subjects, subject)) {
    return NextResponse.json({ error: "Choose an available subject and level." }, { status: 400 });
  }
  const amount = priceFor(tutor.rate_cents_per_hour, minutes);

  const { data: booking, error: bookingError } = await db()
    .from("bookings")
    .insert({ subject, tutor_id: tutor.id, student_name: name, student_email: email, minutes, amount_cents: amount })
    .select("id")
    .single();

  if (bookingError || !booking) {
    return NextResponse.json({ error: "Could not create the booking." }, { status: 500 });
  }

  await notice("New lesson request · payment pending", [name, email, tutor.name, subject, minutes + " minutes", booking.id].join("\n"));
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
            product_data: { name: `${minutes}-minute ${subject} tutoring lesson with ${tutor.name}` },
          },
        },
      ],
      metadata: { booking_id: booking.id },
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
