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

// Dark mode for mail apps that follow the phone setting (Apple Mail, iOS Mail, Outlook apps...). The emails are written in
// light colours; this swaps them when the phone is in dark mode. Gmail ignores this and darkens emails its own way.
const DARK_CSS = `<style>
:root{color-scheme:light dark;supported-color-schemes:light dark;}
@media (prefers-color-scheme: dark){
  body,[style*="background:#eef2ff"]{background:#050a1a !important;}
  [style*="background:#ffffff"]{background:#0c1530 !important;}
  [style*="background:#f3f6ff"]{background:#121e42 !important;}
  [style*="background:#dfe5f5"]{background:#2a3866 !important;}
  [style*="solid #dce4fb"]{border-color:#243360 !important;}
  [style*="color:#0b1533"]{color:#f3f6ff !important;}
  [style*="color:#212a44"]{color:#d5ddf5 !important;}
  [style*="color:#3a4566"]{color:#b9c5e6 !important;}
  [style*="color:#5b6785"]{color:#9fadcf !important;}
}
</style>`;

function shell(opts: { preheader: string; body: string; footer: string }) {
  const url = siteUrl();
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">${DARK_CSS}</head>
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
    .map(([k, v]) => `<tr><td valign="top" width="128" style="width:128px;padding:7px 16px 7px 0;font-family:${FONT};font-size:14px;line-height:21px;color:${MUTED};">${k}</td><td valign="top" style="padding:7px 0;font-family:${FONT};font-size:14px;line-height:21px;color:${INK};font-weight:bold;">${v}</td></tr>`)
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


export type PaymentEmail = { name: string; title: string; description: string; amount: string; image: string; link: string; note: string };

// The "here is your payment link" email. The button and wording follow the product the link is for.
export function paymentEmail(r: PaymentEmail) {
  const first = r.name.split(/\s+/)[0] || r.name || "there";
  const label = r.amount ? `Pay ${esc(r.amount)} now` : "Pay now";
  const body =
    pad(h1(`Hi ${esc(first)}, here’s your payment link.`), 30) +
    pad(p(`Thanks for choosing ZIQ Academy.${r.title ? ` This link is for <b>${esc(r.title)}</b>.` : ""} You pay on Stripe’s secure page and get a receipt by email straight away.`), 14) +
    (r.note ? pad(p(esc(r.note).replace(/\n/g, "<br>")), 14) : "") +
    (r.image ? pad(`<img src="${esc(r.image)}" alt="" width="570" style="display:block;width:100%;max-width:570px;height:auto;border-radius:12px;border:0;">`, 18) : "") +
    pad(detailsPanel(esc(r.title || "Your session"), [
      ["Price", esc(r.amount)],
      ["Details", esc(r.description)],
      ["For", esc(r.name)],
    ]), 20) +
    pad(button(esc(r.link), label), 24) +
    pad(`<p style="margin:0;font-family:${FONT};font-size:12px;line-height:18px;color:${MUTED};">Button not working? Copy this into your browser:<br><a href="${esc(r.link)}" style="color:${BLUE};word-break:break-all;">${esc(r.link)}</a></p>`, 12) +
    pad(h2("What happens next"), 28) +
    pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${[
      "Pay using the button above. It takes about a minute.",
      "Reply to this email with a few times that suit you this week.",
      "We lock in your session and send you the meeting link.",
    ].map((t, i) => `<tr><td valign="top" style="width:34px;padding:6px 0;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="${BLUE}" style="background:${BLUE};border-radius:50%;width:24px;height:24px;font-family:${FONT};font-size:12px;font-weight:bold;color:#ffffff;">${i + 1}</td></tr></table></td><td style="padding:6px 0;font-family:${FONT};font-size:14px;line-height:22px;color:#212a44;">${t}</td></tr>`).join("")}</table>`, 8) +
    pad(p(`If the link won’t open on school Wi-Fi, try mobile data or home Wi-Fi. School filters sometimes block it. Questions? Just reply to this email.`), 22) +
    `<tr><td style="height:26px;line-height:26px;font-size:1px;">&nbsp;</td></tr>`;
  return shell({
    preheader: `Your ZIQ Academy payment link${r.title ? `: ${r.title}` : ""}.`,
    body,
    footer: `ZIQ Academy · IB tutoring for Year 11 and 12, online across Australia<br>You got this email because ZIQ Academy sent you a payment link. <a href="${siteUrl()}/privacy" style="color:${BLUE};">Privacy policy</a>`,
  });
}


export type ReportEmail = {
  name: string; tutor: string; date: string; minutes: number; rating: number; summary: string; homework: string;
  pay?: { title: string; amount: string; description: string; image: string; link: string };
};
const RATING = ["Poor", "Below average", "Good", "Great", "Excellent"];

// The lesson report sent after a session: what we covered, how it went, homework, and (optionally) the payment link.
export function reportEmail(r: ReportEmail) {
  const first = r.name.split(/\s+/)[0] || r.name || "there";
  const stars = (n: number) => Array.from({ length: 5 }, (_, i) => `<span style="display:inline-block;width:14px;height:14px;border-radius:50%;margin-right:5px;background:${i < n ? YELLOW : "#dfe5f5"};"></span>`).join("");
  const para = (t: string) => esc(t).replace(/\n/g, "<br>");
  const dur = r.minutes ? (r.minutes % 60 === 0 ? `${r.minutes / 60} hr` : r.minutes > 60 ? `${Math.floor(r.minutes / 60)} hr ${r.minutes % 60} min` : `${r.minutes} min`) : "";
  const pay = r.pay;
  const body =
    pad(h1(`Tutoring with ${esc(r.tutor)}`), 30) +
    pad(p(`Hi ${esc(first)}, here is your lesson report.`), 12) +
    pad(detailsPanel("Lesson details", [
      ["Date", esc(r.date)],
      ["Length", esc(dur)],
      ["Tutor", esc(r.tutor)],
      ["How it went", r.rating ? `${stars(r.rating)}<span style="font-weight:bold;"> ${r.rating}/5 ${RATING[r.rating - 1]}</span>` : ""],
    ]), 18) +
    pad(h2("What we covered"), 28) +
    pad(p(para(r.summary)), 8) +
    (r.homework ? pad(h2("Homework before the next lesson"), 26) + pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${LINE};border-radius:12px;background:${PANEL};"><tr><td style="padding:14px 18px;font-family:${FONT};font-size:14px;line-height:22px;color:#212a44;">${para(r.homework)}</td></tr></table>`, 8) : "") +
    (pay
      ? pad(h2("Payment"), 30) +
        pad(p(`${pay.title ? `This is the payment link for <b>${esc(pay.title)}</b>.` : "Here is your payment link."} You pay on Stripe’s secure page and get a receipt by email straight away.`), 8) +
        (pay.image ? pad(`<img src="${esc(pay.image)}" alt="" width="570" style="display:block;width:100%;max-width:570px;height:auto;border-radius:12px;border:0;">`, 14) : "") +
        pad(button(esc(pay.link), pay.amount ? `Pay ${esc(pay.amount)} now` : "Pay now"), 16) +
        pad(`<p style="margin:0;font-family:${FONT};font-size:12px;line-height:18px;color:${MUTED};">Button not working? Copy this into your browser:<br><a href="${esc(pay.link)}" style="color:${BLUE};word-break:break-all;">${esc(pay.link)}</a></p>`, 10)
      : "") +
    pad(p(`Questions about the lesson, or want to book the next one? Just reply to this email.`), 28) +
    `<tr><td style="height:26px;line-height:26px;font-size:1px;">&nbsp;</td></tr>`;
  return shell({
    preheader: `Your lesson report from ${r.tutor}, ${r.date}.`,
    body,
    footer: `ZIQ Academy · IB tutoring for Year 11 and 12, online across Australia<br>You got this email because ${esc(r.tutor)} sent you a lesson report. <a href="${siteUrl()}/privacy" style="color:${BLUE};">Privacy policy</a>`,
  });
}


// What the tutor (you) gets after sending a lesson report: proof it went, with the key details.
export function reportSentEmail(r: { name: string; to: string[]; date: string; minutes: number; rating: number; summary: string; homework: string; hasPayment: boolean }) {
  const body =
    pad(h1("Report sent"), 30) +
    pad(p(`Your lesson report for <b>${esc(r.name || "your student")}</b> was sent to <b>${esc(r.to.join(", "))}</b>.${r.hasPayment ? " It included the payment link." : ""}`), 14) +
    pad(detailsPanel("What was sent", [
      ["Student", esc(r.name)],
      ["Sent to", esc(r.to.join(", "))],
      ["Lesson", esc(`${r.date}${r.minutes ? `, ${r.minutes} min` : ""}`)],
      ["How it went", r.rating ? `${r.rating}/5 ${RATING[r.rating - 1]}` : ""],
      ["Summary", esc(r.summary.length > 400 ? r.summary.slice(0, 400) + "..." : r.summary).replace(/\n/g, "<br>")],
      ["Homework", esc(r.homework)],
    ]), 20) +
    pad(button(`${siteUrl()}/admin`, "Open reports in admin"), 24) +
    pad(p(`Replies from the student or parent come straight to your inbox.`), 20) +
    `<tr><td style="height:26px;line-height:26px;font-size:1px;">&nbsp;</td></tr>`;
  return shell({
    preheader: `Your lesson report for ${r.name || "your student"} was sent.`,
    body,
    footer: `ZIQ Academy · this is a confirmation for you, the student did not receive this one.`,
  });
}


// You: "they paid".
export function paidEmail(r: { name: string; amount: string; title: string; payer: string }) {
  const body =
    pad(h1("Payment received"), 30) +
    pad(p(`<b>${esc(r.name)}</b> paid${r.amount ? ` <b>${esc(r.amount)}</b>` : ""}${r.title ? ` for ${esc(r.title)}` : ""} using the link you sent.`), 14) +
    pad(detailsPanel("Payment", [["Student", esc(r.name)], ["Amount", esc(r.amount)], ["For", esc(r.title)], ["Paid by", esc(r.payer)]]), 20) +
    pad(button(`${siteUrl()}/admin`, "Open reports in admin"), 24) +
    `<tr><td style="height:26px;line-height:26px;font-size:1px;">&nbsp;</td></tr>`;
  return shell({ preheader: `${r.name} paid.`, body, footer: `ZIQ Academy · confirmation for you. Stripe also emails your own receipt.` });
}

// Student or parent: a kind nudge with the link and price.
export function reminderEmail(r: { name: string; title: string; amount: string; link: string; date: string }) {
  const first = r.name.split(/\s+/)[0] || r.name || "there";
  const body =
    pad(h1(`A quick reminder, ${esc(first)}`), 30) +
    pad(p(`I hope your studies are going well. This is a friendly note in case the payment for your recent lesson${r.date ? ` (${esc(r.date)})` : ""} slipped through. It happens to everyone, and there’s no rush or worry.`), 14) +
    pad(detailsPanel(esc(r.title || "Your lesson"), [["Amount due", esc(r.amount)], ["Lesson", esc(r.date)]]), 20) +
    pad(button(esc(r.link), r.amount ? `Pay ${esc(r.amount)} now` : "Pay now"), 24) +
    pad(`<p style="margin:0;font-family:${FONT};font-size:12px;line-height:18px;color:${MUTED};">Button not working? Copy this into your browser:<br><a href="${esc(r.link)}" style="color:${BLUE};word-break:break-all;">${esc(r.link)}</a></p>`, 10) +
    pad(p(`If you’ve already paid, thank you, and please ignore this message. If anything is unclear or you’d like to sort it out another way, just reply to this email.`), 24) +
    pad(p(`Thanks so much,<br>Ziad<br>ZIQ Academy`), 14) +
    `<tr><td style="height:26px;line-height:26px;font-size:1px;">&nbsp;</td></tr>`;
  return shell({
    preheader: `A friendly reminder about your ZIQ Academy lesson payment${r.amount ? ` (${r.amount})` : ""}.`,
    body,
    footer: `ZIQ Academy · IB tutoring for Year 11 and 12, online across Australia<br>You got this email because ZIQ Academy sent you a payment link. <a href="${siteUrl()}/privacy" style="color:${BLUE};">Privacy policy</a>`,
  });
}


// You: someone finished step 1 of the free session form but left before picking a time. Has a "send reminder" button.
export function unfinishedAlertEmail(r: FreeRequest & { remindUrl: string }) {
  const tel = r.phone.replace(/[^\d+]/g, "");
  const body =
    pad(h1("They left before picking a time"), 30) +
    pad(p(`<b>${esc(r.name)}</b> (${esc(r.who || "student")}) filled in the free session form but closed the page before choosing a time in the calendar. You can send them a friendly reminder with one click. It has the same calendar for them to book.`), 14) +
    pad(detailsPanel("Their details", [
      ["Name", esc(r.name)],
      ["Phone", `<a href="tel:${esc(tel)}" style="color:${BLUE};text-decoration:none;">${esc(r.phone)}</a>`],
      ["Email", `<a href="mailto:${esc(r.email)}" style="color:${BLUE};text-decoration:none;">${esc(r.email)}</a>`],
      ["Who", esc(r.who)],
      ["Subject", esc(r.subject)],
      ["Year level", esc(r.year)],
    ]), 22) +
    pad(`<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding-right:10px;">${button(esc(r.remindUrl), "Send them a reminder")}</td><td>${button(`${siteUrl()}/admin`, "Open admin", NAVY)}</td></tr></table>`, 26) +
    pad(p(`The button opens a page that asks you to confirm before anything is sent. If they book later, you will get the usual booking email.`), 18) +
    `<tr><td style="height:26px;line-height:26px;font-size:1px;">&nbsp;</td></tr>`;
  return shell({
    preheader: `${r.name} did step 1 but has not picked a time. Send a reminder in one click.`,
    body,
    footer: `Sent by your ZIQ Academy website. Replying to this email goes to ${esc(r.name)}.`,
  });
}

// Student or parent: a kind nudge with a link to the same calendar.
export function unfinishedReminderEmail(r: { name: string; pickUrl: string }) {
  const first = r.name.split(/\s+/)[0] || r.name || "there";
  const body =
    pad(h1(`Hi ${esc(first)}, you’re one step away.`), 30) +
    pad(p(`Thanks for asking for a free session with ZIQ Academy. It looks like you haven’t picked a time yet. Your details are saved, so all that’s left is choosing a time that suits you.`), 14) +
    pad(button(esc(r.pickUrl), "Pick a time"), 22) +
    pad(`<p style="margin:0;font-family:${FONT};font-size:12px;line-height:18px;color:${MUTED};">Button not working? Copy this into your browser:<br><a href="${esc(r.pickUrl)}" style="color:${BLUE};word-break:break-all;">${esc(r.pickUrl)}</a></p>`, 12) +
    pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${LINE};border-radius:12px;background:${PANEL};"><tr><td style="padding:14px 18px;font-family:${FONT};font-size:14px;line-height:22px;color:#212a44;"><b>The session:</b> 30 minutes, one-on-one, free, with no payment details and no commitment. Student and parent are both welcome to join.</td></tr></table>`, 22) +
    pad(p(`If none of the times suit you, open the link and press “None of these times suit me”, or just reply to this email and we’ll find a time together.`), 22) +
    `<tr><td style="height:26px;line-height:26px;font-size:1px;">&nbsp;</td></tr>`;
  return shell({
    preheader: "You haven’t picked a time yet. It takes a minute.",
    body,
    footer: `ZIQ Academy · IB tutoring for Year 11 and 12, online across Australia<br>You got this email because someone asked for a free session using this address. If that wasn’t you, you can ignore it. <a href="${siteUrl()}/privacy" style="color:${BLUE};">Privacy policy</a>`,
  });
}

export function tutorSignInEmail(r: { name: string; link: string }) {
  const first = esc(r.name.split(" ")[0] || "there");
  return shell({
    preheader: "Your sign-in link for the ZIQ tutor portal.",
    body: [
      pad(h1("Sign in to your tutor portal"), 30),
      pad(p(`Hi ${first}, press the button to sign in. The link works for 30 minutes and only on this request.`), 14),
      pad(button(r.link, "Sign in"), 22),
      pad(p("If you did not ask to sign in, you can ignore this email. Nobody can sign in without the link."), 22),
      `<tr><td style="padding:0 0 26px;">&nbsp;</td></tr>`,
    ].join(""),
    footer: "ZIQ Academy tutor portal. This link was requested for your tutor profile.",
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// Tutor applications, approvals, score changes and other website form alerts.

const hostUrl = (sub: "admin" | "tutor") => siteUrl().replace("://www.", "://").replace("://", `://${sub}.`);
export const adminUrl = () => hostUrl("admin");
export const tutorPortalUrl = () => (process.env.PORTAL_URL || hostUrl("tutor")).replace(/\/+$/, "");
const mail = (a: string) => `<a href="mailto:${esc(a)}" style="color:${BLUE};text-decoration:none;">${esc(a)}</a>`;
const closeGap = `<tr><td style="height:26px;line-height:26px;font-size:1px;">&nbsp;</td></tr>`;

// You: any form on the website was submitted. One layout for all of them.
export function formAlertEmail(r: { title: string; intro: string; panel: string; rows: [string, string][]; message?: string; replyTo?: string; buttonLabel?: string; buttonUrl?: string; preheader?: string }) {
  const body =
    pad(h1(esc(r.title)), 30) +
    pad(p(r.intro), 14) +
    pad(detailsPanel(esc(r.panel), r.rows), 22) +
    (r.message
      ? pad(h2("Their message"), 26) + pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-left:4px solid ${BLUE};background:${PANEL};"><tr><td style="padding:12px 16px;font-family:${FONT};font-size:14px;line-height:22px;color:#212a44;white-space:pre-wrap;">${esc(r.message)}</td></tr></table>`, 10)
      : "") +
    pad(`<table role="presentation" cellpadding="0" cellspacing="0"><tr>${r.replyTo ? `<td style="padding-right:10px;">${button(`mailto:${esc(r.replyTo)}`, "Email them")}</td>` : ""}<td>${button(esc(r.buttonUrl || adminUrl()), esc(r.buttonLabel || "Open admin"), NAVY)}</td></tr></table>`, 26) +
    closeGap;
  return shell({
    preheader: r.preheader || r.title,
    body,
    footer: `Sent by your ZIQ Academy website${r.replyTo ? `. Replying to this email goes to them` : ""}.`,
  });
}

export type ApplicationInfo = { name: string; email: string; school: string; ibScore: number | null; atar: number | null; subjects: string[]; bio: string; wwcc: string; hasPhoto: boolean };

// You: someone applied to tutor.
export function applicationAlertEmail(r: ApplicationInfo) {
  return formAlertEmail({
    title: "New tutor application",
    intro: `<b>${esc(r.name)}</b> applied to tutor with ZIQ Academy. Check their card on the Service Victoria status checker, then verify them in admin. They are not on the site until you do.`,
    panel: "Their application",
    rows: [
      ["Name", esc(r.name)],
      ["Email", mail(r.email)],
      ["School", esc(r.school)],
      ["IB score", r.ibScore != null ? `${r.ibScore}/45` : ""],
      ["Notional ATAR", r.atar != null ? String(r.atar) : ""],
      ["Subjects", r.subjects.map(esc).join("<br>")],
      ["WWCC card", esc(r.wwcc)],
      ["Picture", r.hasPhoto ? "Added" : "Not added"],
    ],
    message: r.bio,
    replyTo: r.email,
    buttonLabel: "Review in admin",
    preheader: `${r.name} applied to tutor. Check their WWCC.`,
  });
}

// Applicant: thank you, and what happens next.
export function applicationThanksEmail(r: { name: string }) {
  const first = esc(r.name.split(/\s+/)[0] || "there");
  return shell({
    preheader: "We have your application and will verify your Working with Children Check soon.",
    body: [
      pad(h1(`Thanks for applying, ${first}`), 30),
      pad(p("We’ve received your application to tutor with ZIQ Academy. Thank you for your interest. It means a lot that you want to help other IB students."), 14),
      pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${LINE};border-radius:12px;background:${PANEL};"><tr><td style="padding:16px 20px;font-family:${FONT};font-size:14px;line-height:22px;color:#212a44;"><b>What happens next</b><br>1. We check your Working with Children Check on the Service Victoria status checker.<br>2. Once it’s verified, we email you and your tutor profile goes live.<br>3. You sign in to your tutor portal to see bookings and edit your profile.</td></tr></table>`, 22),
      pad(p("Your profile isn’t public until then, so there’s nothing else you need to do right now. If we need anything else from you, we’ll reply to this email."), 22),
      closeGap,
    ].join(""),
    footer: `ZIQ Academy · IB tutoring for Year 11 and 12, online across Australia<br>You got this email because someone applied to tutor using this address. <a href="${siteUrl()}/privacy" style="color:${BLUE};">Privacy policy</a>`,
  });
}

// Tutor: verified. Welcome to the team.
export function tutorVerifiedEmail(r: { name: string; profileUrl: string }) {
  const first = esc(r.name.split(/\s+/)[0] || "there");
  const portal = tutorPortalUrl();
  return shell({
    preheader: "You’re verified. Welcome to the ZIQ Academy team.",
    body: [
      pad(h1(`You’re verified, ${first}. Welcome to the team!`), 30),
      pad(p("We’ve checked your Working with Children Check and everything is in order. We’re so happy you’re part of ZIQ Academy."), 14),
      pad(p(`Your tutor profile is now live, so families can find you and book a lesson: <a href="${esc(r.profileUrl)}" style="color:${BLUE};">${esc(r.profileUrl)}</a>`), 14),
      pad(button(esc(portal), "Open your tutor portal"), 22),
      pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${LINE};border-radius:12px;background:${PANEL};"><tr><td style="padding:16px 20px;font-family:${FONT};font-size:14px;line-height:22px;color:#212a44;"><b>How to sign in</b><br>Go to the portal and enter this email address. We send you a sign-in link, so there’s no password to remember. From there you can see your bookings, turn availability on or off, and update your profile and picture.</td></tr></table>`, 22),
      pad(p("If you have any questions, just reply to this email."), 22),
      closeGap,
    ].join(""),
    footer: `ZIQ Academy · IB tutoring for Year 11 and 12, online across Australia<br>You got this email because you applied to tutor with ZIQ Academy.`,
  });
}

// You: a tutor asked to change their IB score or notional ATAR. Nothing changes until you approve.
export function scoreRequestAlertEmail(r: { name: string; email: string; ibOld: number | null; ibNew: number | null; atarOld: number | null; atarNew: number | null }) {
  const show = (n: number | null) => (n == null ? "Not set" : String(n));
  return formAlertEmail({
    title: "A tutor wants to change their scores",
    intro: `<b>${esc(r.name)}</b> asked to update their scores. The public profile keeps showing the old numbers until you approve.`,
    panel: "Requested change",
    rows: [
      ["Tutor", esc(r.name)],
      ["Email", mail(r.email)],
      ["IB score", `${show(r.ibOld)} → <span style="color:${BLUE};">${show(r.ibNew)}</span>`],
      ["Notional ATAR", `${show(r.atarOld)} → <span style="color:${BLUE};">${show(r.atarNew)}</span>`],
    ],
    replyTo: r.email,
    buttonLabel: "Approve or decline",
    buttonUrl: `${adminUrl()}/#tutors`,
    preheader: `${r.name} wants to change their IB score or ATAR. Approve or decline in admin.`,
  });
}

// Tutor: you approved or declined the score change.
export function scoreDecisionEmail(r: { name: string; approved: boolean }) {
  const first = esc(r.name.split(/\s+/)[0] || "there");
  return shell({
    preheader: r.approved ? "Your updated scores are now on your profile." : "About your score change request.",
    body: [
      pad(h1(r.approved ? "Your scores are updated" : "We couldn’t update your scores"), 30),
      pad(p(r.approved
        ? `Hi ${first}, we’ve approved your new scores and they now show on your public profile.`
        : `Hi ${first}, we weren’t able to approve the score change you asked for, so your profile still shows the previous numbers. Reply to this email and we’ll sort it out together.`), 14),
      pad(button(esc(tutorPortalUrl()), "Open your tutor portal"), 22),
      closeGap,
    ].join(""),
    footer: "ZIQ Academy tutor portal.",
  });
}
