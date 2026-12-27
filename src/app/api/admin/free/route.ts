import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { isAdmin } from "@/lib/admin";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const form = await req.formData();
  const id = String(form.get("id") ?? "");
  if (String(form.get("action") ?? "") === "delete") {
    if (!id) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    await db().from("free_requests").delete().eq("id", id);
    return NextResponse.redirect(new URL("/admin", req.url), 303);
  }
  const status = String(form.get("status") ?? "");
  if (!id || !["new", "contacted"].includes(status)) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  await db().from("free_requests").update({ status }).eq("id", id);
  return NextResponse.redirect(new URL("/admin", req.url), 303);
}
