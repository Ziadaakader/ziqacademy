import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { makeLinkToken, portalOrigin } from "@/lib/tutorAuth";

export const runtime = "nodejs";

// Admin: open the tutor portal as one of the tutors (for example your own profile) without waiting for an email.
// The link works for 30 minutes and only for someone signed in to admin.
export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const form = await req.formData();
  const tutorId = String(form.get("tutorId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(tutorId)) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  return NextResponse.redirect(`${portalOrigin()}/api/portal/verify?t=${encodeURIComponent(makeLinkToken(tutorId))}`, 303);
}
