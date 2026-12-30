import { stripe } from "@/lib/stripe";

export type StripeTotal = { ok: true; cents: number; count: number } | { ok: false; reason: string };

// Everything Stripe has received (tutor-page bookings and payment links), minus refunds, in AUD.
export async function stripeReceived(): Promise<StripeTotal> {
  if (!process.env.STRIPE_SECRET_KEY) return { ok: false, reason: "Stripe is not connected yet." };
  try {
    let cents = 0, count = 0, n = 0;
    for await (const c of stripe().charges.list({ limit: 100 })) {
      const net = c.amount - c.amount_refunded;
      if (c.status === "succeeded" && c.paid && c.currency === "aud" && net > 0) { cents += net; count++; }
      if (++n > 3000) break;
    }
    return { ok: true, cents, count };
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    if (/permission|not allowed|restricted/i.test(m)) return { ok: false, reason: "Your Stripe key needs Read access to Charges." };
    return { ok: false, reason: "Could not reach Stripe." };
  }
}

// "$60.00" or "60" to cents.
export function toCents(s?: string | null): number {
  const n = parseFloat(String(s ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}
