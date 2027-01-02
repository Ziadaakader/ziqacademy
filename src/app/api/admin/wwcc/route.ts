import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { isAdmin } from "@/lib/admin";
import { portalOrigin } from "@/lib/tutorAuth";
import { notice } from "@/lib/notify";

export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const form = await req.formData();
  const id = String(form.get("tutorId") ?? "");
  const action = form.get("action");
  const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
  const back = () => NextResponse.redirect(new URL("/admin#tutors", req.url), 303);
  if (action === "approve" || action === "decline") {
    const { data, error } = await db().rpc("review_tutor_change", {
      request_id: String(form.get("requestId")), approve: action === "approve",
    });
    if (error || !data) return fail("Request unavailable. Refresh before reviewing.", 409);
    return back();
  }
  if (!id) return fail("Missing tutor");
  if (action === "delete" && form.get("confirm") === "yes") {
    const { error } = await db().from("tutors").delete().eq("id", id).select("id").single();
    if (error) return fail("Tutor could not be deleted.", 409);
    return back();
  }
  const expiry = String(form.get("expiry") ?? "");
  const rate = Number(form.get("rate"));
  if (action !== "verify" || !/^\d{4}-\d{2}-\d{2}$/.test(expiry) ||
      !Number.isFinite(rate) || rate < 10 || rate > 500) return fail("Check the action, expiry and hourly rate.");
  const { data, error } = await db().rpc("verify_tutor", {
    profile_id: id, expiry_date: expiry, rate: Math.round(rate * 100),
  });
  const row = data?.[0];
  if (error || !row) return fail("Verification failed. Check the expiry and tutor details.", 409);
  if (row.first_verification && row.recipient) {
    await notice("Welcome to ZIQ Academy", "Your tutor profile has been verified. Sign in with your application email at " + portalOrigin(), row.recipient);
  }
  return back();
}
