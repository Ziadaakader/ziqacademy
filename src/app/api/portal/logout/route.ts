import { NextResponse } from "next/server";
import { TUTOR_COOKIE } from "@/lib/tutorAuth";

export async function POST() {
  const res = new NextResponse(null, { status: 303, headers: { Location: "/" } });
  res.cookies.set(TUTOR_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
