import { NextResponse } from "next/server";
import { passwordMatches, sessionCookie } from "@/lib/admin";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const form = await req.formData();
  const password = String(form.get("password") ?? "");
  const url = new URL(req.url);

  if (!passwordMatches(password)) {
    return NextResponse.redirect(new URL("/admin?error=1", url), 303);
  }

  const c = sessionCookie();
  const res = NextResponse.redirect(new URL("/admin", url), 303);
  res.cookies.set(c.name, c.value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: c.maxAge,
  });
  return res;
}
