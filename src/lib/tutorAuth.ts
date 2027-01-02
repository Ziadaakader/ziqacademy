import { isAdmin } from "@/lib/admin";
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/supabase";

// Tutors sign in with a link emailed to them (no password to remember or leak).
// Link token: valid 30 minutes. Session cookie: valid 30 days. Both are signed with ADMIN_SECRET.
export const TUTOR_COOKIE = "ziq_tutor";
export const SESSION_SECONDS = 60 * 60 * 24 * 30;

function secret(): string {
  const s = process.env.ADMIN_SECRET;
  if (!s || s.length < 16) throw new Error("ADMIN_SECRET must be set to a long random string");
  return s;
}
const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("hex");
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
const now = () => Math.floor(Date.now() / 1000);

function make(kind: "link" | "session", tutorId: string, seconds: number): string {
  const body = `${kind}.${tutorId}.${now() + seconds}`;
  return `${body}.${sign(body)}`;
}
function read(kind: "link" | "session", token: string | undefined | null): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [k, id, exp, sig] = parts;
  if (k !== kind || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  if (!same(sig, sign(`${k}.${id}.${exp}`))) return null;
  return Number(exp) > now() ? id : null;
}

export const makeLinkToken = (tutorId: string) => make("link", tutorId, 30 * 60);
export const makeSessionToken = (tutorId: string) => make("session", tutorId, SESSION_SECONDS);
export const tutorIdFromLink = (t: string | null) => read("link", t);

export function currentTutorId(): string | null {
  // Host-only admin cookie plus a server-configured profile. No client identity overrides.
  if (isAdmin() && process.env.ADMIN_TUTOR_ID) return process.env.ADMIN_TUTOR_ID;
  return read("session", cookies().get(TUTOR_COOKIE)?.value);
}

export type PortalTutor = {
  id: string; slug: string; name: string; headline: string | null; bio: string | null; school: string | null;
  areas: string | null; subjects: string[]; offers_online: boolean; rate_cents_per_hour: number; visible: boolean;
  wwcc_status: string; atar_equivalent: number | null; ib_score: number | null; photo_url: string | null;
};

export async function currentTutor(): Promise<PortalTutor | null> {
  const id = currentTutorId();
  if (!id) return null;
  const { data } = await db()
    .from("tutors")
    .select("id, slug, name, headline, bio, school, areas, subjects, offers_online, rate_cents_per_hour, visible, wwcc_status, atar_equivalent, ib_score, photo_url")
    .eq("id", id)
    .maybeSingle();
  return (data as PortalTutor | null) ?? null;
}

// Where sign-in links point. Always our own address, never taken from the request, so a forged Host header cannot redirect the link.
export function portalOrigin(): string {
  if (process.env.PORTAL_URL) return process.env.PORTAL_URL.replace(/\/+$/, "");
  const site = (process.env.SITE_URL || "https://ziqacademy.com.au").replace(/\/+$/, "");
  return site.replace("://www.", "://").replace("://", "://tutor.");
}
