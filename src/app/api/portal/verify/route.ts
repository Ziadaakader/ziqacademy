import { NextResponse } from "next/server";
import { SESSION_SECONDS, TUTOR_COOKIE, makeSessionToken, tutorIdFromLink } from "@/lib/tutorAuth";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const id = tutorIdFromLink(new URL(req.url).searchParams.get("t"));
  const res = new NextResponse(null, { status: 303, headers: { Location: id ? "/" : "/?signin=expired" } });
  if (id) res.cookies.set(TUTOR_COOKIE, makeSessionToken(id), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_SECONDS });
  return res;
}
