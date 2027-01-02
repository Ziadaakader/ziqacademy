import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { sendEmail } from "@/lib/notify";
import { tutorSignInEmail } from "@/lib/emailTemplates";
import { makeLinkToken, portalOrigin } from "@/lib/tutorAuth";

export const runtime = "nodejs";

const recent = new Map<string, number>(); // best-effort brake: one link per email per minute on this server

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = String(body?.email ?? "").trim().toLowerCase().slice(0, 200);
  // The answer is always the same, so nobody can use this form to find out which emails are tutors.
  const reply = NextResponse.json({ ok: true });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  const last = recent.get(email) ?? 0;
  if (Date.now() - last < 60_000) return reply;
  recent.set(email, Date.now());

  try {
    const { data } = await db().from("tutor_private").select("tutor_id,email").ilike("email", email.replace(/[\\%_]/g, "\\$&")).maybeSingle();
    const id = (data as { tutor_id: string } | null)?.tutor_id;
    if (!id || data?.email?.toLowerCase() !== email) return reply;
    const { data: t } = await db().from("tutors").select("name").eq("id", id).maybeSingle();
    const link = `${portalOrigin()}/api/portal/verify?t=${encodeURIComponent(makeLinkToken(id))}`;
    await sendEmail({ to: data.email, subject: "Your ZIQ tutor portal sign-in link", html: tutorSignInEmail({ name: (t as { name: string } | null)?.name || "", link }) });
  } catch (e) {
    console.error("portal login failed", e);
  }
  return reply;
}
