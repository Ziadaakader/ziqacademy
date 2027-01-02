import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { isAdmin } from "@/lib/admin";

export const runtime = "nodejs";

// Completion and removal are local records. Neither action changes Stripe.
export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const form = await req.formData();
  const id = String(form.get("id") ?? "");
  if (id && ["complete", "undo"].includes(String(form.get("action")))) {
    const complete = form.get("action") === "complete";
    let query = db().from("bookings").update({ completed_at: complete ? new Date().toISOString() : null })
      .eq("id", id).eq("status", "paid");
    query = complete ? query.is("completed_at", null) : query.not("completed_at", "is", null);
    const { error } = await query.select("id").single();
    if (error) return NextResponse.json({ error: "Booking unavailable or already updated." }, { status: 409 });
    return NextResponse.redirect(new URL("/admin#bookings", req.url), 303);
  }
  if (!id || String(form.get("action") ?? "") !== "delete") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { error } = await db().from("bookings").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.redirect(new URL("/admin#bookings", req.url), 303);
}
