import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { db } from "@/lib/supabase";
import { sendEmail } from "@/lib/notify";
import { alertEmail, confirmationEmail } from "@/lib/emailTemplates";
import { getContent } from "@/lib/content";

export const runtime = "nodejs";

// Cal.com calls this each time someone books, reschedules or cancels.
// Set it up in Cal.com > Settings > Developer > Webhooks, with the same secret as CALCOM_WEBHOOK_SECRET.
function validSignature(raw: string, header: string | null, secret: string) {
  if (!header) return false;
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(header.trim());
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  const secret = process.env.CALCOM_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "CALCOM_WEBHOOK_SECRET is not set" }, { status: 500 });
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get("x-cal-signature-256"), secret)) {
    return NextResponse.json({ error: "Bad signature" }, { status: 401 });
  }

  let body: { triggerEvent?: string; payload?: Record<string, unknown> };
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const event = body.triggerEvent ?? "";
  const pl = (body.payload ?? {}) as {
    startTime?: string; attendees?: { name?: string; email?: string; phoneNumber?: string }[];
    responses?: Record<string, { value?: unknown }>; additionalNotes?: string;
  };
  if (event === "PING") return NextResponse.json({ ok: true });

  const att = pl.attendees?.[0];
  const email = (att?.email ?? "").trim().toLowerCase();
  if (!email) return NextResponse.json({ ok: true });

  if (event === "BOOKING_CANCELLED") {
    await db().from("free_requests").update({ booked_start: null }).eq("email", email);
    return NextResponse.json({ ok: true });
  }
  if (event !== "BOOKING_CREATED" && event !== "BOOKING_RESCHEDULED") return NextResponse.json({ ok: true });

  const start = pl.startTime ? new Date(pl.startTime) : null;
  if (!start || isNaN(start.getTime())) return NextResponse.json({ ok: true });

  // Attach the time to the person's request (the form they filled in just before). Make a new row if they booked directly.
  const { data: rows, error: lookupError } = await db().from("free_requests").select("id")
    .eq("email", email).order("created_at", { ascending: false }).limit(1);
  if (lookupError || !Array.isArray(rows)) return NextResponse.json({ error: "Enquiry lookup failed" }, { status: 503 });
  const previous = rows[0]?.id;
  const write = previous
    ? db().from("free_requests").update({ booked_start: start.toISOString() }).eq("id", previous).eq("email", email)
    : db().from("free_requests").insert({
        name: att?.name || email, email, phone: att?.phoneNumber || "-", message: pl.additionalNotes || null, booked_start: start.toISOString(),
      });
  const { data: row, error } = await write.select("*").maybeSingle();
  if (error || !row?.id || (previous && row.id !== previous)) {
    return NextResponse.json({ error: "Could not attach the booking time" }, { status: error ? 500 : 409 });
  }

  const when = start.toLocaleString("en-AU", { timeZone: "Australia/Melbourne", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
  const owner = process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  if (owner) {
    const err = await sendEmail({
      to: owner, replyTo: email,
      subject: `${event === "BOOKING_RESCHEDULED" ? "Rescheduled" : "Booked"}: ${row?.name || att?.name || email}, ${when}`,
      html: alertEmail({
        name: row?.name || att?.name || email, email, phone: row?.phone || att?.phoneNumber || "",
        preferredTutor: row?.preferred_tutor_name, subject: row?.subject || "", year: row?.year_level || "", who: row?.who || "", message: row?.message || "", when,
      }),
    });
    if (err) console.error("Booking alert not sent:", err);
  }
  // The student or parent gets a branded confirmation too (needs FROM_EMAIL on your verified domain).
  if (process.env.FROM_EMAIL) {
    const info = {
      name: row?.name || att?.name || email, email, phone: row?.phone || att?.phoneNumber || "",
      preferredTutor: row?.preferred_tutor_name, subject: row?.subject || "", year: row?.year_level || "", who: row?.who || "", message: row?.message || "", when,
    };
    const content = await getContent("published").catch(() => null);
    const err = await sendEmail({
      to: email, replyTo: owner || undefined,
      subject: event === "BOOKING_RESCHEDULED" ? "Your free session has moved" : "Your free session is booked",
      html: confirmationEmail(info, content?.faq ?? []),
    });
    if (err) console.error("Booking confirmation not sent:", err);
  }
  return NextResponse.json({ ok: true });
}
