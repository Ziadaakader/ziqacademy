"use client";

import Link from "next/link";
import { useState } from "react";

export default function ApplyForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: f.get("name"),
          email: f.get("email"),
          school: f.get("school"),
          ibScore: f.get("ibScore"),
          subjects: f.get("subjects"),
          bio: f.get("bio"),
          wwccNumber: f.get("wwccNumber"),
          agree: f.get("agree") === "on",
          website: f.get("website"),
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not send your application");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="card" role="status">
        <h2 style={{ fontSize: 26 }}>Application received</h2>
        <p style={{ margin: 0 }}>
          Thank you. We will check your Working with Children Check and email you. Your profile is not public until
          then.
        </p>
      </div>
    );
  }

  return (
    <form className="form card" onSubmit={submit}>
      <label htmlFor="name">
        Full name
        <input id="name" name="name" required maxLength={80} autoComplete="name" />
      </label>
      <label htmlFor="email">
        Email
        <input id="email" name="email" type="email" required maxLength={200} autoComplete="email" />
      </label>
      <label htmlFor="school">
        School or university
        <input id="school" name="school" maxLength={120} />
      </label>
      <label htmlFor="ibScore">
        IB score out of 45 (leave blank if you don't have one yet)
        <input id="ibScore" name="ibScore" inputMode="decimal" maxLength={5} />
      </label>
      <label htmlFor="subjects">
        Subjects you can tutor, separated by commas
        <input id="subjects" name="subjects" required placeholder="IB Biology SL, IB Chemistry HL" />
      </label>
      <label htmlFor="bio">
        Short bio (shown on your profile)
        <textarea
          id="bio"
          name="bio"
          required
          minLength={40}
          maxLength={1000}
          rows={5}
          style={{ font: "inherit", padding: 12, border: "1px solid #8a93a6", borderRadius: 8 }}
        />
      </label>
      <label htmlFor="wwccNumber">
        Working with Children Check card number
        <input id="wwccNumber" name="wwccNumber" required maxLength={20} autoComplete="off" />
      </label>
      {/* Honeypot: real people never see or fill this. */}
      <div style={{ position: "absolute", left: "-9999px" }} aria-hidden="true">
        <label htmlFor="website">
          Leave this empty
          <input id="website" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <label htmlFor="agree" style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, fontWeight: 400 }}>
        <input id="agree" name="agree" type="checkbox" required style={{ marginTop: 6 }} />
        <span>
          I have read the <Link href="/privacy">privacy policy</Link> and agree to my details being stored so my
          application can be assessed.
        </span>
      </label>
      <button className="btn" type="submit" disabled={busy}>
        {busy ? "Sending…" : "Send application"}
      </button>
      {error && <div className="error" role="alert">{error}</div>}
    </form>
  );
}
