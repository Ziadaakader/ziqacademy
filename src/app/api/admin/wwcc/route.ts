import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { isAdmin } from "@/lib/admin";
import { sendEmail } from "@/lib/notify";
import { siteUrl, tutorVerifiedEmail } from "@/lib/emailTemplates";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not allowed" }, { status: 401 });

  const form = await req.formData();
  const tutorId = String(form.get("tutorId") ?? "");
  const action = String(form.get("action") ?? "");
  const expiry = String(form.get("expiry") ?? "");
  const rateDollars = Number(form.get("rate"));

  const to = (msg = "") => NextResponse.redirect(new URL(`/admin${msg ? `?msg=${msg}` : ""}#tutors`, req.url), 303);

  if (!tutorId || !["verify", "reject", "delete"].includes(action)) {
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
    const { data: before } = await db().from("tutors").select("name, slug, wwcc_status").eq("id", tutorId).maybeSingle();
    await db()
      .from("tutor_private")
      .update({ wwcc_expiry: expiry, wwcc_checked_at: new Date().toISOString() })
      .eq("tutor_id", tutorId);
    await db()
      .from("tutors")
      .update({ wwcc_status: "verified", visible: true, rate_cents_per_hour: Math.round(rateDollars * 100) })
      .eq("id", tutorId);

    // The welcome email goes out once, the first time they are verified. Saving a new rate later does not send it again.
    const b = before as { name: string; slug: string; wwcc_status: string } | null;
    if (b && b.wwcc_status !== "verified") {
      const { data: priv } = await db().from("tutor_private").select("email").eq("tutor_id", tutorId).maybeSingle();
      const email = (priv as { email: string | null } | null)?.email;
      if (email && process.env.FROM_EMAIL) {
        const err = await sendEmail({
          to: email,
          replyTo: process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL || undefined,
          subject: "You’re verified. Welcome to ZIQ Academy",
          html: tutorVerifiedEmail({ name: b.name, profileUrl: `${siteUrl()}/tutors/${b.slug}` }),
        });
        if (err) { console.error("Verified email not sent:", err); return to("mailfail"); }
        return to("verified");
      }
      return to(email ? "verified-nomail" : "verified-noaddress");
    }
  } else if (action === "delete") {
    // A tutor who has bookings stays, because those are payment records. Hide them instead (they drop off the site).
    const { count } = await db().from("bookings").select("id", { count: "exact", head: true }).eq("tutor_id", tutorId);
    if ((count ?? 0) > 0) {
      await db().from("tutors").update({ visible: false }).eq("id", tutorId);
      return to("hasbookings");
    }
    await db().from("tutors").delete().eq("id", tutorId);
    return to("deleted");
  } else {
    await db().from("tutors").update({ wwcc_status: "rejected", visible: false }).eq("id", tutorId);
  }

  return to();
}
