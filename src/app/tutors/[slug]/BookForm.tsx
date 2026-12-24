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
          <option value={30}>30 minutes · {dollars(priceFor(rateCentsPerHour, 30))}</option>
          <option value={60}>60 minutes · {dollars(priceFor(rateCentsPerHour, 60))}</option>
          <option value={90}>90 minutes · {dollars(priceFor(rateCentsPerHour, 90))}</option>
        </select>
      </label>
      <label htmlFor="name">
        Student name
        <input id="name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label htmlFor="email">
        Email
        <input id="email" type="email" required maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <button className="btn" type="submit" disabled={busy}>
        {busy ? "Opening checkout…" : `Pay ${dollars(priceFor(rateCentsPerHour, minutes))} with Stripe`}
      </button>
      {error && <div className="error" role="alert">{error}</div>}
      <div className="muted" style={{ fontSize: 13 }}>
        You pay on Stripe's secure page. After payment, the tutor emails you to arrange a time.
      </div>
    </form>
  );
}
