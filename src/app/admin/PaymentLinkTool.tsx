"use client";

import { useState } from "react";

const RATINGS = ["Poor", "Below average", "Good", "Great", "Excellent"];
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Melbourne" });

type F = {
  name: string; email: string; email2: string; rating: number; summary: string; date: string; minutes: string; homework: string;
  link: string; title: string; amount: string; description: string; image: string; note: string;
};
const blank = (): F => ({ name: "", email: "", email2: "", rating: 0, summary: "", date: today(), minutes: "60", homework: "", link: "", title: "", amount: "", description: "", image: "", note: "" });

const box: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 12, padding: 20, border: "1px solid var(--line)", borderRadius: 14 };

// One form for what you send after a lesson: the report (what we covered, homework, how it went) and, if you want,
// the payment link in the same email, so a payment never goes out without the lesson notes.
export default function PaymentLinkTool() {
  const [f, setF] = useState<F>(blank());
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState("");
  const [html, setHtml] = useState("");
  const set = (k: keyof F) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  async function call(action: "lookup" | "preview" | "send") {
    setBusy(action); setMsg(null);
    try {
      const r = await fetch("/api/admin/payment-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...f }) });
      const j = await r.json();
      if (!r.ok) { setMsg({ ok: false, text: j.error || "Something went wrong" }); return; }
      if (action === "lookup") {
        setF((p) => ({ ...p, title: j.info.title || p.title, amount: j.info.amount || p.amount, description: j.info.description || p.description, image: j.info.image || p.image }));
        setMsg({ ok: true, text: "Filled in from Stripe. Check the details, then preview or send." });
      } else if (action === "preview") setHtml(j.html);
      else {
        setMsg({ ok: true, text: `Sent to ${[f.email, f.email2].join(" ").split(/[\s,;]+/).filter(Boolean).join(" and ")}.${j.ownerNote ? " " + j.ownerNote : j.owner ? ` A confirmation is on its way to ${j.owner}.` : ""}${j.saved === false ? " The copy was not saved: run supabase/lesson_reports.sql in Supabase." : ""}` });
        setF(blank()); setHtml("");
      }
    } catch { setMsg({ ok: false, text: "Could not reach the server." }); }
    finally { setBusy(""); }
  }

  return (
    <div style={box}>
      <h3 style={{ fontSize: 22, margin: 0 }}>Tutoring with Ziad</h3>

      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontWeight: 700, marginBottom: 6 }}>How did the lesson go?</legend>
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
          {RATINGS.map((l, i) => (
            <label key={l} htmlFor={`rt${i + 1}`} style={{ display: "flex", gap: 8, alignItems: "center", flexDirection: "row" }}>
              <input id={`rt${i + 1}`} type="radio" name="rating" checked={f.rating === i + 1} onChange={() => setF((p) => ({ ...p, rating: i + 1 }))} /> {i + 1} - {l}
            </label>
          ))}
        </div>
      </fieldset>

      <label htmlFor="lr-summary"><b>Summary</b>
        <textarea id="lr-summary" rows={5} value={f.summary} onChange={set("summary")} placeholder="What we covered, what clicked, what to work on next." />
      </label>
      <div className="muted" style={{ fontSize: 13, marginTop: -6 }}>Shared with the student or parent.</div>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <label htmlFor="lr-date" style={{ flex: "1 1 180px" }}><b>Lesson date</b>
          <input id="lr-date" type="date" value={f.date} onChange={set("date")} />
        </label>
        <label htmlFor="lr-min" style={{ flex: "1 1 180px" }}><b>Length</b>
          <select id="lr-min" value={f.minutes} onChange={set("minutes")}>
            {[30, 45, 60, 75, 90, 120].map((m) => <option key={m} value={m}>{m} minutes</option>)}
          </select>
        </label>
      </div>

      <label htmlFor="lr-hw"><b>Homework</b>
        <textarea id="lr-hw" rows={3} value={f.homework} onChange={set("homework")} placeholder="Optional. Anything you've asked them to do before the next lesson." />
      </label>

      <hr style={{ border: 0, borderTop: "1px solid var(--line)", width: "100%" }} />
      <b>Payment link (optional)</b>
      <label htmlFor="pl-link">Stripe payment link
        <input id="pl-link" placeholder="https://buy.stripe.com/..." value={f.link} onChange={set("link")} />
      </label>
      <div><button type="button" className="btn small" disabled={!!busy || !f.link} onClick={() => call("lookup")}>{busy === "lookup" ? "Looking up..." : "Fill in from Stripe"}</button></div>
      {f.link && (
        <>
          <label htmlFor="pl-title">Product or session name<input id="pl-title" value={f.title} onChange={set("title")} placeholder="IB Maths, 60 minutes" /></label>
          <label htmlFor="pl-amount">Price shown on the button<input id="pl-amount" value={f.amount} onChange={set("amount")} placeholder="$90.00" /></label>
        </>
      )}

      <hr style={{ border: 0, borderTop: "1px solid var(--line)", width: "100%" }} />
      <label htmlFor="pl-name">Student name<input id="pl-name" value={f.name} onChange={set("name")} /></label>
      <label htmlFor="pl-email">Send to (student or parent). Several addresses are fine, separated by commas<input id="pl-email" type="text" value={f.email} onChange={set("email")} /></label>
      <label htmlFor="pl-email2">Also send to (optional)<input id="pl-email2" type="text" value={f.email2} onChange={set("email2")} /></label>
      {!f.summary && f.link && (
        <label htmlFor="pl-note">Personal note (for a payment-only email)<textarea id="pl-note" rows={2} value={f.note} onChange={set("note")} /></label>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="btn small" disabled={!!busy} onClick={() => call("preview")}>{busy === "preview" ? "Loading..." : "Preview"}</button>
        <button type="button" className="btn" disabled={!!busy || !f.email} onClick={() => call("send")}>{busy === "send" ? "Sending..." : "Send report"}</button>
      </div>
      {msg && <div role="status" style={{ fontSize: 14, color: msg.ok ? "#15803d" : "#d33" }}>{msg.text}</div>}
      {html && <iframe title="Email preview" srcDoc={html} sandbox="" style={{ width: "100%", height: 820, border: "1px solid var(--line)", borderRadius: 12, background: "#fff" }} />}
    </div>
  );
}
