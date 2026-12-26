// Sends email through Resend (resend.com).
// Returns null when the email was accepted, or a short reason when it was not.
export async function sendEmail(opts: { to: string; subject: string; html: string; replyTo?: string }): Promise<string | null> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return "RESEND_API_KEY is not set on this deployment";
  const from = process.env.FROM_EMAIL || "ZIQ Academy <onboarding@resend.dev>";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [opts.to], subject: opts.subject, html: opts.html, reply_to: opts.replyTo }),
    });
    if (res.ok) return null;
    const body = await res.text();
    console.error("Resend refused the email:", res.status, body);
    return `Resend said ${res.status}: ${body.slice(0, 300)}`;
  } catch (e) {
    console.error("Could not reach Resend:", e);
    return "Could not reach Resend";
  }
}

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
