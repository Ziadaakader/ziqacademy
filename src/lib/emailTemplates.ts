// HTML for the emails the site sends. Emails need table layouts and inline styles, so this looks old-fashioned on purpose.
// To change wording, edit the text below. Keep the ${...} parts as they are.
import { esc } from "@/lib/notify";

const NAVY = "#050a1a";
const BLUE = "#4a66ff";
const YELLOW = "#ffd84a";
const INK = "#0b1533";
const MUTED = "#5b6785";
const PAGE = "#eef2ff";
const PANEL = "#f3f6ff";
const LINE = "#dce4fb";
const FONT = "Inter,Arial,Helvetica,sans-serif";
const HEAD = "'Bricolage Grotesque','Trebuchet MS',Arial,sans-serif";

export const siteUrl = () => (process.env.SITE_URL || "https://ziqacademy.com.au").replace(/\/+$/, "");

function shell(opts: { preheader: string; body: string; footer: string }) {
  const url = siteUrl();
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"></head>
<body style="margin:0;padding:0;background:${PAGE};">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;color:${PAGE};">${esc(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAGE};"><tr><td align="center" style="padding:28px 12px;">
  <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:#ffffff;border:1px solid ${LINE};border-radius:16px;">
    <tr><td align="center" bgcolor="${NAVY}" style="background:${NAVY};border-radius:16px 16px 0 0;padding:0;line-height:0;font-size:0;">
      <a href="${url}" style="text-decoration:none;"><img src="${url}/brand/ziq-email-header.png" width="640" height="130" alt="ZIQ Academy" style="display:block;border:0;width:100%;max-width:640px;height:auto;border-radius:16px 16px 0 0;"></a>
    </td></tr>
    <tr><td bgcolor="${YELLOW}" style="background:${YELLOW};height:4px;line-height:4px;font-size:1px;">&nbsp;</td></tr>
    ${opts.body}
    <tr><td style="padding:18px 35px 24px;border-top:1px solid ${LINE};border-radius:0 0 16px 16px;font-family:${FONT};font-size:12px;line-height:18px;color:${MUTED};">
      ${opts.footer}
    </td></tr>
  </table>
</td></tr></table></body></html>`;
}

const h1 = (t: string) => `<h1 style="margin:0;font-family:${HEAD};font-size:28px;line-height:36px;color:${INK};font-weight:700;">${t}</h1>`;
const h2 = (t: string) => `<h2 style="margin:0;font-family:${HEAD};font-size:20px;line-height:26px;color:${INK};font-weight:700;">${t}</h2>`;
const p = (t: string) => `<p style="margin:0;font-family:${FONT};font-size:15px;line-height:24px;color:#212a44;">${t}</p>`;
const pad = (inner: string, top = 26) => `<tr><td style="padding:${top}px 35px 0;">${inner}</td></tr>`;

const button = (href: string, label: string, bg = BLUE, fg = "#ffffff") =>
  `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="${bg}" style="background:${bg};border-radius:50px;padding:12px 28px;text-align:center;">
    <a href="${href}" style="font-family:${FONT};font-size:14px;line-height:16px;font-weight:bold;color:${fg};text-decoration:none;display:inline-block;">${label}</a></td></tr></table>`;

function detailsPanel(title: string, rows: [string, string][]) {
  const trs = rows
    .filter(([, v]) => v)
    .map(([k, v]) => `<tr><td valign="top" style="width:110px;padding:5px 0;font-family:${FONT};font-size:14px;line-height:21px;color:${MUTED};">${k}</td><td style="padding:5px 0;font-family:${FONT};font-size:14px;line-height:21px;color:${INK};font-weight:bold;">${v}</td></tr>`)
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${LINE};border-radius:16px;background:${PANEL};">
    <tr><td bgcolor="${NAVY}" style="background:${NAVY};border-radius:15px 15px 0 0;padding:14px 20px;font-family:${HEAD};font-size:17px;line-height:22px;font-weight:600;color:#ffffff;">${title}</td></tr>
    <tr><td style="padding:12px 20px 14px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${trs}</table></td></tr></table>`;
}

export type FreeRequest = { name: string; email: string; phone: string; subject: string; year: string; who: string; message: string; when?: string; noTime?: boolean };

// What the student or parent receives.
export function confirmationEmail(r: FreeRequest, faq: { q: string; a: string }[]) {
  const first = r.name.split(/\s+/)[0] || r.name;
  const steps = (r.when
    ? [
        "Look out for the calendar invite from Cal.com. It has your meeting link.",
        "Have a topic or a question you are stuck on ready.",
        "Join at your time. We run 30 minutes, one-on-one.",
      ]
    : [
        "Your tutor reads your request and picks times that suit you.",
        "They contact you by email or phone with those times.",
        "You pick one and we run your free 30-minute session online.",
      ])
    .map((t, i) => `<tr><td valign="top" style="width:26px;padding:5px 0;font-family:${HEAD};font-size:15px;line-height:23px;color:${BLUE};font-weight:bold;">${i + 1}</td><td style="padding:5px 0;font-family:${FONT};font-size:15px;line-height:23px;color:#212a44;">${t}</td></tr>`)
    .join("");
  const faqs = faq
    .slice(0, 3)
    .map((f) => `<tr><td style="padding:0 0 14px;"><div style="font-family:${FONT};font-size:15px;line-height:22px;color:${INK};font-weight:bold;">${esc(f.q)}</div><div style="font-family:${FONT};font-size:14px;line-height:22px;color:#3a4566;padding-top:3px;">${esc(f.a)}</div></td></tr>`)
    .join("");

  const body =
    pad(h1(r.when ? `You’re booked, ${esc(first)}.` : `You’re in, ${esc(first)}.`), 30) +
    pad(p(r.when
      ? `Your free session with ZIQ Academy is on <b>${esc(r.when)}</b> (Melbourne time). You can reschedule or cancel from the Cal.com invite.`
      : `Thanks for asking for a free session with ZIQ Academy. <b>Your tutor will contact you with times for the session.</b> You don’t need to do anything else right now.`), 14) +
    pad(detailsPanel(r.when ? "Your booking" : "Your request", [
      ...(r.when ? [["Session time", esc(r.when)] as [string, string]] : []),
      ["Name", esc(r.name)],
      ["Phone", esc(r.phone)],
      ["Email", esc(r.email)],
      ["Subject", esc(r.subject)],
      ["Year level", esc(r.year)],
    ]), 22) +
    pad(h2("What happens next"), 28) +
    pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${steps}</table>`, 8) +
    pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${LINE};border-radius:12px;background:${PANEL};"><tr><td style="padding:14px 18px;font-family:${FONT};font-size:14px;line-height:22px;color:#212a44;"><b>The session:</b> 30 minutes, one-on-one, free, with no payment details and no commitment. Student and parent are both welcome to join.</td></tr></table>`, 22) +
    (faqs ? pad(h2("Quick answers"), 30) + pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${faqs}</table>`, 12) : "") +
    pad(`${button(siteUrl(), "Visit ziqacademy.com.au")}`, 8) +
    pad(p(`Need to change something? Just reply to this email.`), 22) +
    `<tr><td style="height:26px;line-height:26px;font-size:1px;">&nbsp;</td></tr>`;

  return shell({
    preheader: r.when ? `Your free session is booked for ${r.when}.` : "Your tutor will contact you with times for your free session.",
    body,
    footer: `ZIQ Academy · IB tutoring for Year 11 and 12, online across Australia<br>You got this email because someone asked for a free session using this address. If that wasn’t you, you can ignore it. <a href="${siteUrl()}/privacy" style="color:${BLUE};">Privacy policy</a>`,
  });
}

// What the tutor (you) receives.
export function alertEmail(r: FreeRequest) {
  const tel = r.phone.replace(/[^\d+]/g, "");
  const body =
    pad(h1(r.when ? `Free session booked` : r.noTime ? `No time suited them` : `New free session request`), 30) +
    pad(p(r.when
      ? `<b>${esc(r.name)}</b> (${esc(r.who || "student")}) picked a time: <b>${esc(r.when)}</b>. It is in your calendar.`
      : r.noTime
        ? `<b>${esc(r.name)}</b> (${esc(r.who || "student")}) looked at your calendar and none of the times suit them. Contact them to find a time.`
        : `<b>${esc(r.name)}</b> (${esc(r.who || "student")}) wants a free session. Reply with times that suit them.`), 14) +
    pad(detailsPanel("Their details", [
      ...(r.when ? [["Session time", esc(r.when)] as [string, string]] : []),
      ["Name", esc(r.name)],
      ["Phone", `<a href="tel:${esc(tel)}" style="color:${BLUE};text-decoration:none;">${esc(r.phone)}</a>`],
      ["Email", `<a href="mailto:${esc(r.email)}" style="color:${BLUE};text-decoration:none;">${esc(r.email)}</a>`],
      ["Who", esc(r.who)],
      ["Subject", esc(r.subject)],
      ["Year level", esc(r.year)],
    ]), 22) +
    (r.message
      ? pad(h2("Their message"), 26) + pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-left:4px solid ${BLUE};background:${PANEL};"><tr><td style="padding:12px 16px;font-family:${FONT};font-size:14px;line-height:22px;color:#212a44;white-space:pre-wrap;">${esc(r.message)}</td></tr></table>`, 10)
      : "") +
    pad(`<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding-right:10px;">${button(`mailto:${esc(r.email)}?subject=${encodeURIComponent("Your free ZIQ Academy session")}`, "Email them")}</td><td>${button(`${siteUrl()}/admin`, "Open admin", NAVY)}</td></tr></table>`, 26) +
    pad(p(`After you’ve been in touch, mark it as contacted in the admin list.`), 18) +
    `<tr><td style="height:26px;line-height:26px;font-size:1px;">&nbsp;</td></tr>`;

  return shell({
    preheader: `${r.name} asked for a free session. ${r.subject || ""} ${r.year || ""}`.trim(),
    body,
    footer: `Sent by your ZIQ Academy website. Replying to this email goes to ${esc(r.name)}.`,
  });
}
