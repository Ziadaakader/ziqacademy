"use client";

import Link from "next/link";
import { useState } from "react";

export default function SignIn({ expired }: { expired?: boolean }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setState("sending");
    try {
      const r = await fetch("/api/portal/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(j.error || "Something went wrong. Try again."); setState("idle"); return; }
      setState("sent");
    } catch { setErr("No connection. Try again."); setState("idle"); }
  }

  return (
    <main className="wrap page-in" style={{ paddingBlock: 72, maxWidth: 480 }}>
      <div className="form card glassy">
        <h1 style={{ fontSize: 32 }}>Tutor portal</h1>
        {state === "sent" ? (
          <div role="status" style={{ display: "grid", gap: 10, lineHeight: 1.6 }}>
            <b>Check your inbox.</b>
            <span className="muted">If {email} belongs to a ZIQ tutor, a sign-in link is on its way. It works for 30 minutes. Nothing arrived after a few minutes? Check spam, or try again.</span>
            <button type="button" className="btn small quiet" onClick={() => setState("idle")}>Use a different email</button>
          </div>
        ) : (
          <form onSubmit={submit} style={{ display: "grid", gap: 16 }}>
            <p className="muted" style={{ margin: 0, lineHeight: 1.6 }}>See your bookings, update your profile and choose when you take new students. We email you a sign-in link, so there is no password to remember.</p>
            {expired && <div className="error" role="alert">That link has expired. Request a new one below.</div>}
            <label htmlFor="pt-email">
              Email you applied with
              <input id="pt-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            {err && <div className="error" role="alert">{err}</div>}
            <button className="btn" type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Email me a sign-in link"}</button>
          </form>
        )}
        <div style={{ borderTop: "1px solid var(--line)", paddingTop: 16, display: "grid", gap: 8 }}>
          <b>New tutor?</b>
          <span className="muted" style={{ lineHeight: 1.6 }}>Apply to join ZIQ. We check your Working with Children Check before you appear on the tutor list.</span>
          <div><Link href="/apply" className="btn small ghost">Apply to tutor with ZIQ</Link></div>
        </div>
      </div>
    </main>
  );
}
