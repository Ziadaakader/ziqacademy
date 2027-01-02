import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { isAdmin } from "@/lib/admin";

export const runtime = "nodejs";

// Admin: set the email a tutor signs in to the tutor portal with (and gets emails at).
export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const form = await req.formData();
  const tutorId = String(form.get("tutorId") ?? "");
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const to = (msg: string) => NextResponse.redirect(new URL(`/admin?msg=${msg}#tutors`, req.url), 303);
  if (!tutorId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return to("bademail");

  const { data: taken } = await db().from("tutor_private").select("tutor_id").eq("email", email).neq("tutor_id", tutorId).limit(1);
  if (taken && taken.length) return to("emailtaken");

  const { data: has } = await db().from("tutor_private").select("tutor_id").eq("tutor_id", tutorId).maybeSingle();
  const { error } = has
    ? await db().from("tutor_private").update({ email }).eq("tutor_id", tutorId)
    : await db().from("tutor_private").insert({ tutor_id: tutorId, email });
  return to(error ? "emailfail" : "emailsaved");
}
