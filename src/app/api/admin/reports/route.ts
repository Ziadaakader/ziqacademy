import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { isAdmin } from "@/lib/admin";
import { sendEmail } from "@/lib/notify";
import { reminderEmail } from "@/lib/emailTemplates";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const form = await req.formData();
  const id = String(form.get("id") ?? "");
  if (!id) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const action = String(form.get("action") ?? "delete");
  if (action === "paid") {
    await db().from("lesson_reports").update({ paid_at: new Date().toISOString(), paid_by: "marked by hand" }).eq("id", id);
    return NextResponse.redirect(new URL("/admin", req.url), 303);
  }
  if (action === "remind") {
    const { data } = await db().from("lesson_reports").select("*").eq("id", id).limit(1);
    const r = (data ?? [])[0] as { student_name: string | null; student_email: string; sent_to: string | null; payment_link: string | null; payment_title: string | null; payment_amount: string | null; lesson_date: string | null; paid_at: string | null; remind_count: number | null } | undefined;
    if (!r || !r.payment_link || r.paid_at) return NextResponse.redirect(new URL("/admin", req.url), 303);
    const to = (r.sent_to || r.student_email).split(",").map((e) => e.trim()).filter(Boolean);
    const date = r.lesson_date ? new Date(r.lesson_date + "T12:00:00").toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" }) : "";
    const html = reminderEmail({ name: r.student_name || "", title: r.payment_title || "", amount: r.payment_amount || "", link: r.payment_link, date });
    const owner = process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL;
    for (const t of to) {
      const err = await sendEmail({ to: t, replyTo: owner || undefined, subject: `A friendly reminder${r.payment_title ? `: ${r.payment_title}` : ""}`, html });
      if (err) return NextResponse.json({ error: err }, { status: 502 });
    }
    await db().from("lesson_reports").update({ reminded_at: new Date().toISOString(), remind_count: (r.remind_count ?? 0) + 1 }).eq("id", id);
    return NextResponse.redirect(new URL("/admin", req.url), 303);
  }
  await db().from("lesson_reports").delete().eq("id", id);
  return NextResponse.redirect(new URL("/admin", req.url), 303);
}
