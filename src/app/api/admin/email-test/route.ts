import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { sendEmail } from "@/lib/notify";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const to = process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  let result: string;
  if (!to) result = "NOTIFY_EMAIL is not set on this deployment";
  else {
    const err = await sendEmail({ to, subject: "ZIQ Academy test email", html: "<p>This is a test. Email alerts are working.</p>" });
    result = err ?? "ok";
  }
  const url = new URL("/admin", req.url);
  url.searchParams.set("mail", result);
  return NextResponse.redirect(url, 303);
}
