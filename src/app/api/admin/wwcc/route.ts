import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { isAdmin } from "@/lib/admin";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not allowed" }, { status: 401 });

  const form = await req.formData();
  const tutorId = String(form.get("tutorId") ?? "");
  const action = String(form.get("action") ?? "");
  const expiry = String(form.get("expiry") ?? "");
  const rateDollars = Number(form.get("rate"));

  if (!tutorId || !["verify", "reject"].includes(action)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (action === "verify") {
    // Only verify after you have checked the card on your state's official WWCC check.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiry)) {
      return NextResponse.json({ error: "Enter the card's expiry date" }, { status: 400 });
    }
    if (!Number.isFinite(rateDollars) || rateDollars < 10 || rateDollars > 500) {
      return NextResponse.json({ error: "Enter an hourly rate between $10 and $500" }, { status: 400 });
    }
    await db()
      .from("tutor_private")
      .update({ wwcc_expiry: expiry, wwcc_checked_at: new Date().toISOString() })
      .eq("tutor_id", tutorId);
    await db()
      .from("tutors")
      .update({ wwcc_status: "verified", visible: true, rate_cents_per_hour: Math.round(rateDollars * 100) })
      .eq("id", tutorId);
  } else {
    await db().from("tutors").update({ wwcc_status: "rejected", visible: false }).eq("id", tutorId);
  }

  return NextResponse.redirect(new URL("/admin", req.url), 303);
}
