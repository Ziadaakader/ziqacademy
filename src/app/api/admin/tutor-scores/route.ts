import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { isAdmin } from "@/lib/admin";
import { sendEmail } from "@/lib/notify";
import { scoreDecisionEmail } from "@/lib/emailTemplates";

export const runtime = "nodejs";

// Admin: approve or decline a tutor's request to change their IB score or notional ATAR.
export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const form = await req.formData();
  const id = String(form.get("id") ?? "");
  const action = String(form.get("action") ?? "");
  const to = (msg: string) => NextResponse.redirect(new URL(`/admin?msg=${msg}#tutors`, req.url), 303);
  if (!id || !["approve", "decline"].includes(action)) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const { data } = await db().from("tutor_score_requests").select("id, tutor_id, ib_score, atar, status").eq("id", id).maybeSingle();
  const r = data as { id: string; tutor_id: string; ib_score: number | null; atar: number | null; status: string } | null;
  if (!r || r.status !== "pending") return to("scores-gone");

  if (action === "approve") {
    const { error } = await db().from("tutors").update({ ib_score: r.ib_score, atar_equivalent: r.atar }).eq("id", r.tutor_id);
    if (error) return to("scores-error");
  }
  await db().from("tutor_score_requests").update({ status: action === "approve" ? "approved" : "declined", decided_at: new Date().toISOString() }).eq("id", id);

  // Tell the tutor, once FROM_EMAIL is an address on your verified domain.
  if (process.env.FROM_EMAIL) {
    const [{ data: t }, { data: priv }] = await Promise.all([
      db().from("tutors").select("name").eq("id", r.tutor_id).maybeSingle(),
      db().from("tutor_private").select("email").eq("tutor_id", r.tutor_id).maybeSingle(),
    ]);
    const email = (priv as { email: string | null } | null)?.email;
    if (email) {
      const err = await sendEmail({ to: email, replyTo: process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL || undefined, subject: action === "approve" ? "Your scores are updated" : "About your score change", html: scoreDecisionEmail({ name: (t as { name: string } | null)?.name || "", approved: action === "approve" }) });
      if (err) console.error("Score decision email not sent:", err);
    }
  }
  return to(action === "approve" ? "scores-approved" : "scores-declined");
}
