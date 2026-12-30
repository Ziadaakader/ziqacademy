"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

// Accepts "name/event" or a full cal.com link and returns the embed address, or "" when Cal.com is not set up.
function calUrl(link: string, p: { name: string; email: string; notes: string }) {
  const l = link.trim().replace(/^https?:\/\/(www\.)?cal\.com\//, "").replace(/^\/+|\/+$/g, "");
  if (!l) return "";
  const q = new URLSearchParams({ embed: "true", layout: "month_view", theme: "dark", name: p.name, email: p.email, notes: p.notes });
  return `https://cal.com/${l}?${q.toString()}`;
}

export default function FreeForm({ subjects, calLink = "" }: { subjects: string[]; calLink?: string }) {
  const [noTime, setNoTime] = useState<"idle" | "sending" | "sent">("idle");
  const [picked, setPicked] = useState({ name: "", email: "", notes: "" });
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  // If they leave after step 1 without picking a time, tell the site so you can email them a reminder.
  const waiting = state === "done" && !!calLink && noTime === "idle";
  useEffect(() => {
    if (!waiting || !picked.email) return;
    const leave = () => {
      try { navigator.sendBeacon("/api/free-session/unfinished", new Blob([JSON.stringify({ email: picked.email })], { type: "application/json" })); } catch {}
    };
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, [waiting, picked.email]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setState("sending");
    const f = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/free-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(f.entries())),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error || "Something went wrong. Please try again."); setState("idle"); return; }
      setPicked({ name: String(f.get("name") ?? ""), email: String(f.get("email") ?? ""), notes: [f.get("subject"), f.get("year"), f.get("message")].filter(Boolean).join(" | ") });
      setState("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("Could not send. Check your connection and try again.");
      setState("idle");
    }
  }

  const embed = state === "done" ? calUrl(calLink, picked) : "";
  if (state === "done" && embed) {
    return (
      <div role="status" className="page-in" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="steps" aria-label="Progress"><span className=""><i>✓</i>Your details</span><hr /><span className="on"><i>2</i>Pick a time</span></div>
        <h2 style={{ fontSize: 28 }}>Pick a time</h2>
        <p style={{ margin: 0, lineHeight: 1.6 }}>
          Thanks {picked.name.split(/\s+/)[0]}, your details are saved. Choose a time that suits you and it goes straight into your tutor&apos;s calendar.
        </p>
        <iframe title="Pick a time" src={embed} style={{ width: "100%", height: 720, border: "1px solid var(--line)", borderRadius: 16, background: "transparent" }} />
        {noTime === "sent" ? (
          <div role="status" style={{ padding: 16, border: "1px solid var(--line)", borderRadius: 12, lineHeight: 1.6 }}>
            <b>Got it.</b> Your tutor will contact you by email or phone to find a time that suits you. We&apos;ve sent you an email too.
          </div>
        ) : (
          <button
            type="button"
            className="btn"
            disabled={noTime === "sending"}
            onClick={async () => {
              setNoTime("sending");
              try { await fetch("/api/free-session/no-time", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: picked.email }) }); } catch {}
              setNoTime("sent");
            }}
          >
            {noTime === "sending" ? "Sending..." : "None of these times suit me"}
          </button>
        )}
        <div><Link href="/" className="btn">Back to the site</Link></div>
      </div>
    );
  }
  if (state === "done") {
    return (
      <div role="status" style={{ display: "flex", flexDirection: "column", gap: 12, padding: 24, border: "1px solid var(--line)", borderRadius: 16 }}>
        <h2 style={{ fontSize: 28 }}>You’re booked in</h2>
        <p style={{ margin: 0, lineHeight: 1.6 }}>
          Thanks. Your tutor will contact you with times for the session, by email or phone.
        </p>
        <div><Link href="/" className="btn">Back to the site</Link></div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="form card glassy" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {calLink && <div className="steps" aria-label="Progress"><span className="on"><i>1</i>Your details</span><hr /><span className=""><i>2</i>Pick a time</span></div>}
      <label htmlFor="who">
        I am a
        <select id="who" name="who" defaultValue="Student">
          <option>Student</option>
          <option>Parent</option>
        </select>
      </label>
      <label htmlFor="name">
        Your name
        <input id="name" name="name" required maxLength={100} autoComplete="name" />
      </label>
      <label htmlFor="email">
        Email
        <input id="email" name="email" type="email" required maxLength={200} autoComplete="email" />
      </label>
      <label htmlFor="phone">
        Phone number
        <input id="phone" name="phone" type="tel" required maxLength={30} autoComplete="tel" inputMode="tel" placeholder="04xx xxx xxx" />
      </label>
      <label htmlFor="subject">
        Subject
        <select id="subject" name="subject" defaultValue="">
          <option value="">Not sure yet</option>
          {subjects.map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      <label htmlFor="year">
        Year level
        <select id="year" name="year" defaultValue="">
          <option value="">Choose one</option>
          <option>Year 11</option>
          <option>Year 12</option>
        </select>
      </label>
      <label htmlFor="message">
        Anything you want us to know (optional)
        <textarea id="message" name="message" rows={4} maxLength={1000} placeholder="Your goals, or times that suit you" />
      </label>
      {/* Hidden from people. Bots tend to fill it in. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-9999px" }}>
        <label htmlFor="website">Website<input id="website" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {error && <div className="error" role="alert">{error}</div>}
      <div>
        <button className="btn lg" type="submit" disabled={state === "sending"}>
          {state === "sending" ? "Sending..." : calLink ? "Next: pick a time" : "Book my free session"}
        </button>
      </div>
      <p style={{ margin: 0, fontSize: 13, opacity: 0.7 }}>
        We only use your details to arrange your session. See our <Link href="/privacy">privacy policy</Link>.
      </p>
    </form>
  );
}
