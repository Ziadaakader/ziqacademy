// Sends email through Resend (resend.com).
// Returns null when the email was accepted, or a short reason when it was not.
export async function sendEmail(opts: { to: string; subject: string; html: string; replyTo?: string }): Promise<string | null> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return "RESEND_API_KEY is not set on this deployment";
  const from = process.env.FROM_EMAIL || "ZIQ Academy <onboarding@resend.dev>";
  try {
    // Resend only allows about 2 emails per second, so when several go out together it can answer 429.
    // Wait a moment and try again, up to 4 times, instead of dropping the email.
    for (let attempt = 0; attempt < 4; attempt++) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [opts.to], subject: opts.subject, html: opts.html, reply_to: opts.replyTo }),
      });
      if (res.ok) return null;
      const body = await res.text();
      if (res.status === 429 && attempt < 3) { await new Promise((r) => setTimeout(r, 900 * (attempt + 1))); continue; }
      console.error("Resend refused the email:", res.status, body);
      return `Resend said ${res.status}: ${body.slice(0, 300)}`;
    }
    return "Resend is busy, try again in a minute";
  } catch (e) {
    console.error("Could not reach Resend:", e);
    return "Could not reach Resend";
  }
}

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Never include login tokens, WWCC details or uploaded files in form alerts.
export async function notice(subject: string, message: string, to = process.env.NOTIFY_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL) {
  if (!to) return console.error("Missing notification recipient", subject);
  const error = await sendEmail({ to, subject, html: "<p>" + esc(message).replace(/\n/g, "<br>") + "</p>" });
  if (error) console.error("Delivery failed", subject, error);
}
