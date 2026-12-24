import { NextResponse } from "next/server";
import Stripe from "stripe";
import { db } from "@/lib/supabase";
import { stripe } from "@/lib/stripe";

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

  return NextResponse.json({ received: true });
}
