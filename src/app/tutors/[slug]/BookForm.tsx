"use client";

import { useState } from "react";
import { dollars, priceFor } from "@/lib/format";

export default function BookForm({ tutorId, rateCentsPerHour }: { tutorId: string; rateCentsPerHour: number }) {
  const [minutes, setMinutes] = useState(60);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (minutes === 0) { window.location.href = "/book/free"; return; }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tutorId, minutes, name, email }),
      });
      const body = await res.json();
      if (!res.ok || !body.url) throw new Error(body.error || "Could not start checkout");
      window.location.href = body.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <label htmlFor="minutes">
        Lesson length
        <select id="minutes" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
          <option value={0}>Free trial · 30 minutes · $0</option>
          <option value={30}>30 minutes · {dollars(priceFor(rateCentsPerHour, 30))}</option>
          <option value={60}>60 minutes · {dollars(priceFor(rateCentsPerHour, 60))}</option>
          <option value={90}>90 minutes · {dollars(priceFor(rateCentsPerHour, 90))}</option>
        </select>
      </label>
      {minutes !== 0 && (
        <>
          <label htmlFor="name">
            Student name
            <input id="name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label htmlFor="email">
            Email
            <input id="email" type="email" required maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
        </>
      )}
      <button className="btn" type="submit" disabled={busy}>
        {minutes === 0 ? "Book your free trial" : busy ? "Opening checkout…" : `Pay ${dollars(priceFor(rateCentsPerHour, minutes))} with Stripe`}
      </button>
      {error && <div className="error" role="alert">{error}</div>}
      <div className="muted" style={{ fontSize: 13 }}>
        {minutes === 0
          ? "No payment needed. You'll fill in a short form and your tutor will contact you with times."
          : "You pay on Stripe's secure page. After payment, the tutor emails you to arrange a time."}
      </div>
    </form>
  );
}
