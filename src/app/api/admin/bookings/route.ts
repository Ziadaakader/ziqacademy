import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { isAdmin } from "@/lib/admin";

export const runtime = "nodejs";

// Removes a booking from your list. It does not touch Stripe or refund anyone.
export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const form = await req.formData();
  const id = String(form.get("id") ?? "");
  if (!id || String(form.get("action") ?? "") !== "delete") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { error } = await db().from("bookings").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.redirect(new URL("/admin#bookings", req.url), 303);
}
