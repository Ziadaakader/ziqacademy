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
    const { data } = await db().from("tutor_private").select("tutor_id").ilike("email", email.replace(/[\\%_]/g, (c) => "\\" + c)).limit(1).maybeSingle();
    let id = (data as { tutor_id: string } | null)?.tutor_id;
    // The site owner is also a tutor. If their own email is not saved on their tutor profile, it still gets them in.
    if (!id) {
      const owner = (process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL || "").trim().toLowerCase();
      if (owner && owner === email) {
        const { data: own } = await db().from("tutors").select("id").ilike("name", "ziad%").limit(2);
        if (own && own.length === 1) id = (own[0] as { id: string }).id;
      }
    }
    if (!id) return reply;
    const { data: t } = await db().from("tutors").select("name").eq("id", id).maybeSingle();
    const link = `${portalOrigin()}/api/portal/verify?t=${encodeURIComponent(makeLinkToken(id))}`;
    await sendEmail({ to: email, subject: "Your ZIQ tutor portal sign-in link", html: tutorSignInEmail({ name: (t as { name: string } | null)?.name || "", link }) });
  } catch (e) {
    console.error("portal login failed", e);
  }
  return reply;
}
