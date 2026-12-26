"use client";

import { useState } from "react";
import Link from "next/link";

export default function FreeForm({ subjects }: { subjects: string[] }) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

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
      setState("done");
    } catch {
      setError("Could not send. Check your connection and try again.");
      setState("idle");
    }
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
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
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
          {state === "sending" ? "Sending..." : "Book my free session"}
        </button>
      </div>
      <p style={{ margin: 0, fontSize: 13, opacity: 0.7 }}>
        We only use your details to arrange your session. See our <Link href="/privacy">privacy policy</Link>.
      </p>
    </form>
  );
}
