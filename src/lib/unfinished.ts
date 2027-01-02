import { createHmac, timingSafeEqual } from "crypto";
import { db } from "@/lib/supabase";
import { sendEmail } from "@/lib/notify";
import { siteUrl, unfinishedAlertEmail, unfinishedReminderEmail } from "@/lib/emailTemplates";

export type FreeRow = {
  id: string; name: string; email: string; phone: string; preferred_tutor_name?: string | null; subject: string | null; year_level: string | null; who: string | null; message: string | null;
  booked_start?: string | null; no_time?: boolean | null; unfinished_alerted_at?: string | null; unfinished_reminded_at?: string | null;
};

function key() {
  const s = process.env.ADMIN_SECRET;
  if (!s || s.length < 16) throw new Error("ADMIN_SECRET must be set");
  return s;
}
export const sigFor = (id: string) => createHmac("sha256", key()).update("free-request:" + id).digest("hex").slice(0, 40);
export function sigOk(id: string, sig: string) {
  try {
    const a = Buffer.from(sigFor(id)), b = Buffer.from(sig || "");
    return a.length === b.length && timingSafeEqual(a, b);
  } catch { return false; }
}
export const pickUrl = (id: string) => `${siteUrl()}/book/pick?id=${encodeURIComponent(id)}&sig=${sigFor(id)}`;
export const remindUrl = (id: string) => `${siteUrl()}/api/free-session/remind?id=${encodeURIComponent(id)}&sig=${sigFor(id)}`;

export async function getRow(id: string): Promise<FreeRow | null> {
  const { data } = await db().from("free_requests").select("*").eq("id", id).limit(1);
  return ((data ?? [])[0] as FreeRow | undefined) ?? null;
}

const info = (r: FreeRow) => ({ name: r.name, email: r.email, phone: r.phone, preferredTutor: r.preferred_tutor_name, subject: r.subject || "", year: r.year_level || "", who: r.who || "", message: r.message || "" });

// Emails the owner that someone left after step 1.
export async function alertOwner(r: FreeRow): Promise<string | null> {
  const owner = process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  if (!owner) return "NOTIFY_EMAIL is not set";
  return sendEmail({ to: owner, replyTo: r.email, subject: `They left before picking a time: ${r.name}`, html: unfinishedAlertEmail({ ...info(r), remindUrl: remindUrl(r.id) }) });
}

// Sends the student the "you haven't picked a time yet" email. Returns an error message or null.
export async function sendReminder(r: FreeRow): Promise<string | null> {
  if (r.booked_start) return "They have already booked a time.";
  if (!process.env.FROM_EMAIL) return "FROM_EMAIL is not set, so emails to students cannot be sent yet.";
  const owner = process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  const err = await sendEmail({ to: r.email, replyTo: owner || undefined, subject: "Pick a time for your free ZIQ Academy session", html: unfinishedReminderEmail({ name: r.name, pickUrl: pickUrl(r.id) }) });
  if (err) return err;
  await db().from("free_requests").update({ unfinished_reminded_at: new Date().toISOString() }).eq("id", r.id);
  return null;
}
