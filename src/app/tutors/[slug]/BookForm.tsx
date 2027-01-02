"use client";

import { useState } from "react";
import { dollars, priceFor } from "@/lib/format";
import { Chips, Field, Tiles } from "@/components/FormKit";

export default function BookForm({ tutorId, rateCentsPerHour, subjects = [] }: { tutorId: string; rateCentsPerHour: number; subjects?: string[] }) {
  const [minutes, setMinutes] = useState(0);
  const [subject, setSubject] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (minutes === 0) { window.location.href = "/book/free"; return; }
    if (subjects.length && !subject) { setError("Choose the subject and level for this lesson."); return; }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tutorId, minutes, name, email, subject }),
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
    <form className="form fk" onSubmit={submit}>
      <Tiles name="minutes" legend="Lesson length" value={String(minutes)} onChange={(x) => setMinutes(Number(x))} options={[
        { value: "0", label: "Free trial", sub: "30 min · $0" },
        { value: "30", label: "30 min", sub: dollars(priceFor(rateCentsPerHour, 30)) },
        { value: "60", label: "60 min", sub: dollars(priceFor(rateCentsPerHour, 60)) },
        { value: "90", label: "90 min", sub: dollars(priceFor(rateCentsPerHour, 90)) },
      ]} />
      {minutes !== 0 && (
        <>
          {subjects.length > 0 && <Chips legend="Subject and level" hint="Pick one. This tutor teaches these levels." values={subject ? [subject] : []} onToggle={(x) => setSubject(x === subject ? "" : x)} options={subjects} />}
          <Field id="name" label="Student name"><input id="name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field id="email" label="Email" hint="Your receipt and booking details go here."><input id="email" type="email" required maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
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
