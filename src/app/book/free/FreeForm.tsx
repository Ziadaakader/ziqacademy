"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Field, ParentIcon, Section, StudentIcon, Tiles } from "@/components/FormKit";
import LevelRows, { type LevelValue } from "@/components/LevelRows";
import { CURRICULUM, type Course } from "@/lib/levels";

// Accepts "name/event" or a full cal.com link and returns the embed address, or "" when Cal.com is not set up.
function calUrl(link: string, p: { name: string; email: string; notes: string }) {
  const l = link.trim().replace(/^https?:\/\/(www\.)?cal\.com\//, "").replace(/^\/+|\/+$/g, "");
  if (!l) return "";
  const q = new URLSearchParams({ embed: "true", layout: "month_view", theme: "dark", name: p.name, email: p.email, notes: p.notes });
  return `https://cal.com/${l}?${q.toString()}`;
}

export default function FreeForm({ courses, calLink = "" }: { courses: Course[]; calLink?: string }) {
  const [noTime, setNoTime] = useState<"idle" | "sending" | "sent">("idle");
  const [picked, setPicked] = useState({ name: "", email: "", notes: "" });
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  // The form, one step at a time. What they type is kept on this device so a refresh does not lose it.
  const EMPTY = { who: "", first: "", last: "", email: "", phone: "", student: "", year: "", levels: {} as LevelValue, message: "" };
  const [v, setV] = useState(EMPTY);
  const [step, setStep] = useState(1);
  const [maxStep, setMaxStep] = useState(1);
  const [tried, setTried] = useState(false);
  const [restored, setRestored] = useState(false);
  const [ready, setReady] = useState(false);
  const DRAFT = "ziq-free-draft-v1";
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && d.v && (d.v.who || d.v.first || d.v.email)) { setV({ ...EMPTY, ...d.v }); setStep(Math.min(4, Number(d.step) || 1)); setMaxStep(Math.min(4, Number(d.maxStep) || 1)); setRestored(true); }
      }
    } catch {}
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!ready || state === "done") return;
    try { localStorage.setItem(DRAFT, JSON.stringify({ v, step, maxStep })); } catch {}
  }, [v, step, maxStep, ready, state]);
  const set = (k: Exclude<keyof typeof EMPTY, "levels">, val: string) => setV((o) => ({ ...o, [k]: val }));
  const clearDraft = () => { try { localStorage.removeItem(DRAFT); } catch {} setV(EMPTY); setStep(1); setMaxStep(1); setTried(false); setRestored(false); };

  const isParent = v.who === "Parent";
  const nameOk = (t: string) => /^[\p{L}][\p{L}\s'’.-]*$/u.test(t.trim());
  const digits = v.phone.replace(/\D/g, "");
  const err = {
    first: !v.first.trim() ? "Enter your first name." : !nameOk(v.first) ? "Please use letters only." : "",
    last: !v.last.trim() ? "Enter your last name." : !nameOk(v.last) ? "Please use letters only." : "",
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim()) ? "Enter a valid email address." : "",
    phone: !/^[\d\s()+-]+$/.test(v.phone) || digits.length < 8 || digits.length > 15 ? "Enter a valid phone number." : "",
    student: isParent && v.student.trim() && !nameOk(v.student) ? "Please use letters only." : "",
  };
  const step2Ok = !err.first && !err.last && !err.email && !err.phone && !err.student;
  const goto = (n: number) => {
    setTried(false);
    setStep(n);
    setMaxStep((m) => Math.max(m, n));
    setTimeout(() => {
      const el = document.getElementById("fs" + n);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
      (el?.querySelector("input:not([type=radio]):not([type=checkbox]), textarea") as HTMLElement | null)?.focus({ preventScroll: true });
    }, 60);
  };
  // "IB Mathematics AA HL, IB Chemistry SL": what the student picked, with the level on each one.
  const picked_ = courses.filter((c) => v.levels[c.key]).map((c) => `${CURRICULUM} ${c.base} ${v.levels[c.key]}`);
  const sec = (n: number) => (step === n ? "open" : n <= maxStep ? "done" : "pending") as "open" | "done" | "pending";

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
    if (step === 2) { setTried(true); if (step2Ok) goto(3); return; }
    if (step === 3) { setTried(true); if (v.year) goto(4); return; }
    if (step !== 4) return;
    setError("");
    setState("sending");
    const name = `${v.first.trim()} ${v.last.trim()}`.trim();
    const subject = picked_.join(", ").slice(0, 300);
    const message = [isParent && v.student.trim() ? `Student: ${v.student.trim()}` : "", v.message.trim()].filter(Boolean).join("\n");
    const website = String(new FormData(e.currentTarget).get("website") ?? "");
    try {
      const res = await fetch("/api/free-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ who: v.who, name, email: v.email.trim(), phone: v.phone.trim(), subject, year: v.year, message, website }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error || "Something went wrong. Please try again."); setState("idle"); return; }
      setPicked({ name, email: v.email.trim(), notes: [subject, v.year, message].filter(Boolean).join(" | ") });
      try { localStorage.removeItem(DRAFT); } catch {}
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

  const stepsBar = calLink ? <div className="steps" aria-label="Progress"><span className="on"><i>1</i>Your details</span><hr /><span className=""><i>2</i>Pick a time</span></div> : null;

  return (
    <form onSubmit={submit} className="fk" noValidate>
      {stepsBar}
      {restored && (
        <div className="fk-banner" role="status">
          <span aria-hidden="true">✓</span>
          <div><b>Picked up where you left off</b>We saved what you had typed on this device. Nothing has been sent yet. <button type="button" onClick={clearDraft}>Starting fresh? Clear the form</button></div>
        </div>
      )}

      <Section id="fs1" n={1} title="Who is booking?" state={sec(1)} summary={v.who} onEdit={() => goto(1)}>
        <Tiles name="who" legend="I am a" value={v.who} onChange={(x) => { set("who", x); goto(2); }} options={[
          { value: "Student", label: "Student", sub: "Booking for myself", icon: StudentIcon },
          { value: "Parent", label: "Parent", sub: "Booking for my child", icon: ParentIcon },
        ]} />
        <p className="fk-note">Pick one to carry on.</p>
      </Section>

      <Section id="fs2" n={2} title={isParent ? "Your details" : "Your details"} state={sec(2)} summary={`${v.first} ${v.last}`.trim()} onEdit={() => goto(2)}>
        <div className="fk-div"><span>{isParent ? "Parent details" : "Student details"}</span><hr /></div>
        <div className="fk-grid">
          <Field id="first" label="First name" error={tried ? err.first : ""}><input id="first" value={v.first} onChange={(e) => set("first", e.target.value)} maxLength={50} autoComplete="given-name" /></Field>
          <Field id="last" label="Last name" error={tried ? err.last : ""}><input id="last" value={v.last} onChange={(e) => set("last", e.target.value)} maxLength={50} autoComplete="family-name" /></Field>
          <Field id="email" label="Email" error={tried ? err.email : ""} hint="We send your booking confirmation here."><input id="email" type="email" value={v.email} onChange={(e) => set("email", e.target.value)} maxLength={200} autoComplete="email" /></Field>
          <Field id="phone" label="Phone number" error={tried ? err.phone : ""} hint="Mobile is best."><input id="phone" type="tel" inputMode="tel" value={v.phone} onChange={(e) => set("phone", e.target.value)} maxLength={30} autoComplete="tel" placeholder="04xx xxx xxx" /></Field>
        </div>
        {isParent && (
          <>
            <div className="fk-div"><span>Student details</span><hr /></div>
            <div className="fk-grid">
              <Field id="student" label="Your child’s first name (optional)" error={tried ? err.student : ""}><input id="student" value={v.student} onChange={(e) => set("student", e.target.value)} maxLength={50} /></Field>
            </div>
          </>
        )}
        <div className="fk-next">
          <button type="button" className="btn" onClick={() => { setTried(true); if (step2Ok) goto(3); }}>Continue</button>
          <button type="button" className="btn quiet" onClick={() => goto(1)}>Back</button>
        </div>
      </Section>

      <Section id="fs3" n={3} title="Year and subject" state={sec(3)} summary={[v.year, picked_.join(", ")].filter(Boolean).join(" · ")} onEdit={() => goto(3)}>
        <Tiles big name="year" legend="Which year level?" value={v.year} onChange={(x) => set("year", x)} options={[
          { value: "Year 11", label: "11", sub: "Year 11 IB" },
          { value: "Year 12", label: "12", sub: "Year 12 IB" },
        ]} />
        <fieldset className="fk-tiles-wrap">
          <legend>Which subjects, and at what level?</legend>
          <p className="fk-hint">Choose SL or HL for each subject you want help with. Not sure yet? Skip this.</p>
          <LevelRows mode="student" courses={courses} value={v.levels} onChange={(l) => setV((o) => ({ ...o, levels: l }))} />
        </fieldset>
        <div className="fk-next">
          <button type="button" className="btn" onClick={() => { setTried(true); if (v.year) goto(4); }}>Continue</button>
          <button type="button" className="btn quiet" onClick={() => goto(2)}>Back</button>
        </div>
        {tried && !v.year && <p className="fk-err" role="alert">Choose Year 11 or Year 12.</p>}
      </Section>

      <Section id="fs4" n={4} title="Anything else?" state={sec(4)} summary={v.message ? "Added a note" : "Optional"} onEdit={() => goto(4)}>
        <div className="fk-field wide">
          <label htmlFor="message">Goals, or times that suit you (optional)</label>
          <textarea id="message" rows={4} maxLength={900} value={v.message} onChange={(e) => set("message", e.target.value)} placeholder="For example: aiming for a 6 or 7 in Maths AA HL, free after 4pm" />
        </div>
        {/* Hidden from people. Bots tend to fill it in. */}
        <div aria-hidden="true" style={{ position: "absolute", left: "-9999px" }}>
          <label htmlFor="website">Website<input id="website" name="website" tabIndex={-1} autoComplete="off" /></label>
        </div>
        {error && <div className="error" role="alert">{error}</div>}
        <div className="fk-next">
          <button className="btn lg" type="submit" disabled={state === "sending"}>
            {state === "sending" ? "Sending..." : calLink ? "Next: pick a time" : "Book my free session"}
          </button>
          <button type="button" className="btn quiet" onClick={() => goto(3)}>Back</button>
        </div>
        <p className="fk-note">We only use your details to arrange your session. See our <Link href="/privacy">privacy policy</Link>.</p>
      </Section>
    </form>
  );
}
