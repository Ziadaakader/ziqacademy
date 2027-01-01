import { NextResponse, type NextRequest } from "next/server";

// Separate addresses for the private parts of the site:
//   admin.ziqacademy.com.au  is the admin area, with no /admin in the address
//   tutor.ziqacademy.com.au  is the tutor portal (sign-in, bookings, profile)
// Everything else (api, files, the builder's previews, /apply, public tutor pages) works exactly as on www.
const ADMIN_PARTS = ["builder", "edit", "studio"];

export function middleware(req: NextRequest) {
  const host = (req.headers.get("host") || "").toLowerCase();
  const url = req.nextUrl;
  const p = url.pathname;

  if (host.startsWith("admin.")) {
    if (p === "/admin" || p.startsWith("/admin/")) {
      const u = url.clone();
      u.pathname = p.slice("/admin".length) || "/";
      return NextResponse.redirect(u, 307);
    }
    const first = p.split("/")[1] || "";
    if (p === "/" || ADMIN_PARTS.includes(first)) {
      const u = url.clone();
      u.pathname = "/admin" + (p === "/" ? "" : p);
      return NextResponse.rewrite(u);
    }
  }

  if (host.startsWith("tutor.")) {
    if (p === "/portal" || p.startsWith("/portal/")) {
      const u = url.clone();
      u.pathname = "/";
      return NextResponse.redirect(u, 307);
    }
    if (p === "/") {
      const u = url.clone();
      u.pathname = "/portal";
      return NextResponse.rewrite(u);
    }
  }
  return NextResponse.next();
}

// Skip static files and Next internals.
export const config = { matcher: ["/((?!_next/|.*\\..*).*)"] };
