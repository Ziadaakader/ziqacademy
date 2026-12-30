import { getRow, sendReminder, sigOk } from "@/lib/unfinished";
import { esc } from "@/lib/notify";

export const runtime = "nodejs";

// The page behind the "Send them a reminder" button in your email. It asks first, so email scanners
// that open links cannot send the reminder by accident.
const page = (inner: string, status = 200) =>
  new Response(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Send a reminder</title></head>
<body style="margin:0;background:#050b1a;color:#eaf0ff;font-family:Inter,Arial,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:20px;">
<div style="max-width:460px;width:100%;background:#0a1432;border:1px solid #1f2e57;border-radius:20px;padding:28px;line-height:1.6;">${inner}</div></body></html>`, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });

const btn = "display:inline-block;background:#4a66ff;color:#fff;border:0;border-radius:50px;padding:12px 26px;font-size:15px;font-weight:700;cursor:pointer;text-decoration:none;";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const id = u.searchParams.get("id") || "", sig = u.searchParams.get("sig") || "";
  if (!id || !sigOk(id, sig)) return page("<h2 style='margin:0 0 8px'>This link doesn’t work</h2><p>It may be incomplete. Open the email again, or send the reminder from the admin page.</p>", 400);
  const r = await getRow(id);
  if (!r) return page("<h2 style='margin:0 0 8px'>Request not found</h2><p>It may have been deleted from the admin page.</p>", 404);
  if (r.booked_start) return page(`<h2 style="margin:0 0 8px">${esc(r.name)} has already booked</h2><p>No reminder is needed. Check your calendar.</p>`);
  return page(`<h2 style="margin:0 0 8px">Remind ${esc(r.name)}?</h2>
<p style="margin:0 0 6px;color:#9fadcf">We’ll email <b style="color:#eaf0ff">${esc(r.email)}</b> a kind note saying they haven’t picked a time yet, with the same calendar to book.</p>
${r.unfinished_reminded_at ? `<p style="color:#ffd84d;margin:6px 0">You already sent one reminder. Sending again is fine.</p>` : ""}
<form method="post" style="margin-top:18px"><input type="hidden" name="id" value="${esc(id)}"><input type="hidden" name="sig" value="${esc(sig)}"><button style="${btn}" type="submit">Send reminder</button></form>`);
}

export async function POST(req: Request) {
  const f = await req.formData();
  const id = String(f.get("id") ?? ""), sig = String(f.get("sig") ?? "");
  if (!id || !sigOk(id, sig)) return page("<h2 style='margin:0 0 8px'>This link doesn’t work</h2>", 400);
  const r = await getRow(id);
  if (!r) return page("<h2 style='margin:0 0 8px'>Request not found</h2>", 404);
  const err = await sendReminder(r);
  if (err) return page(`<h2 style="margin:0 0 8px">Not sent</h2><p>${esc(err)}</p>`, 502);
  return page(`<h2 style="margin:0 0 8px">Reminder sent</h2><p>${esc(r.name)} has been emailed. If they book, you’ll get the usual booking email.</p>`);
}
