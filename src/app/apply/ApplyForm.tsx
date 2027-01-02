"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Field, Section } from "@/components/FormKit";
import LevelRows, { type LevelValue } from "@/components/LevelRows";
import { CURRICULUM, buildSubjects, condense, parseAtar, parseIb, type Course } from "@/lib/levels";

const EMPTY = { name: "", email: "", school: "", ibScore: "", atar: "", levels: {} as LevelValue, other: "", bio: "", photo: "", wwcc: "", agree: false };
const DRAFT = "ziq-apply-draft-v1";

export default function ApplyForm({ courses = [] }: { courses?: Course[] }) {
  const [v, setV] = useState(EMPTY);
  const [step, setStep] = useState(1);
  const [maxStep, setMaxStep] = useState(1);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [restored, setRestored] = useState(false);
  const [ready, setReady] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoErr, setPhotoErr] = useState("");

  // Crops the picture to a square, shrinks it and uploads it, so phone photos are fine.
  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoErr(""); setPhotoBusy(true);
    try {
      const bmp = await createImageBitmap(file);
      const side = Math.min(bmp.width, bmp.height), out = Math.min(600, side);
      const c = document.createElement("canvas"); c.width = out; c.height = out;
      c.getContext("2d")!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, out, out);
      const blob: Blob | null = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.88));
      if (!blob) throw new Error("x");
      const fd = new FormData(); fd.append("file", new File([blob], "photo.jpg", { type: "image/jpeg" }));
      const res = await fetch("/api/apply/photo", { method: "POST", body: fd });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "x");
      set("photo", j.url);
    } catch (e) {
      setPhotoErr(e instanceof Error && e.message !== "x" ? e.message : "That picture could not be used. Try a JPG or PNG.");
    } finally { setPhotoBusy(false); }
  }

  // What they type stays on this device, so a refresh does not lose it. The WWCC number and the tick box are never saved.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && d.v && (d.v.name || d.v.email)) { setV({ ...EMPTY, ...d.v, wwcc: "", agree: false }); setStep(Math.min(4, Number(d.step) || 1)); setMaxStep(Math.min(4, Number(d.maxStep) || 1)); setRestored(true); }
      }
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready || done) return;
    try { localStorage.setItem(DRAFT, JSON.stringify({ v: { ...v, wwcc: "", agree: false }, step, maxStep })); } catch {}
  }, [v, step, maxStep, ready, done]);

  const set = <K extends keyof typeof EMPTY>(k: K, val: (typeof EMPTY)[K]) => setV((o) => ({ ...o, [k]: val }));
  const clearDraft = () => { try { localStorage.removeItem(DRAFT); } catch {} setV(EMPTY); setStep(1); setMaxStep(1); setTried(false); setRestored(false); };

  // What they picked, in the shape it is saved: the highest level studied counts for that level and SL below it.
  const picks = courses.filter((c) => v.levels[c.key]).map((c) => ({ base: c.base, level: v.levels[c.key] as "SL" | "HL" }));
  const otherList = v.other.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
  const allSubjects = buildSubjects(picks, otherList);
  const score = v.ibScore.trim();
  const err = {
    name: v.name.trim().length < 2 ? "Enter your full name." : "",
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim()) ? "Enter a valid email address." : "",
    score: parseIb(score).error,
    atar: parseAtar(v.atar).error,
    subjects: allSubjects.length ? "" : "Choose at least one subject.",
    bio: v.bio.trim().length < 40 ? `Write at least 40 characters (${v.bio.trim().length} so far).` : "",
    wwcc: v.wwcc.trim().length < 4 ? "Enter your card number." : "",
    agree: v.agree ? "" : "Tick the box to continue.",
  };
  const ok = [true, !err.name && !err.email && !err.score && !err.atar, !err.subjects, !err.bio, !err.wwcc && !err.agree];
  const goto = (n: number) => {
    setTried(false);
    setStep(n);
    setMaxStep((m) => Math.max(m, n));
    setTimeout(() => {
      const el = document.getElementById("as" + n);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
      (el?.querySelector("input:not([type=radio]):not([type=checkbox]), textarea") as HTMLElement | null)?.focus({ preventScroll: true });
    }, 60);
  };
  const sec = (n: number) => (step === n ? "open" : n <= maxStep ? "done" : "pending") as "open" | "done" | "pending";
  const next = (n: number) => { setTried(true); if (ok[n]) goto(n + 1); };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step < 4) { next(step); return; }
    setTried(true);
    if (!ok[4]) return;
    setBusy(true);
    setError("");
    const website = String(new FormData(e.currentTarget).get("website") ?? "");
    try {
      const res = await fetch("/api/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: v.name.trim(), email: v.email.trim(), school: v.school.trim(), ibScore: score, atar: v.atar.trim(), courses: picks.map((p) => ({ name: p.base, level: p.level })), other: otherList, bio: v.bio.trim(), photoUrl: v.photo, wwccNumber: v.wwcc.trim(), agree: v.agree, website }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not send your application");
      try { localStorage.removeItem(DRAFT); } catch {}
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="card glassy page-in" role="status">
        <h2 style={{ fontSize: 26 }}>Application received</h2>
        <p style={{ margin: 0 }}>
          Thank you for your interest in tutoring with ZIQ. We have emailed you a confirmation. We will check your Working with Children Check and email you once you are verified. Your profile is not public until then.
        </p>
      </div>
    );
  }

  return (
    <form className="fk" onSubmit={submit} noValidate>
      {restored && (
        <div className="fk-banner" role="status">
          <span aria-hidden="true">✓</span>
          <div><b>Picked up where you left off</b>We saved what you had typed on this device. Nothing has been sent yet. <button type="button" onClick={clearDraft}>Starting fresh? Clear the form</button></div>
        </div>
      )}

      <Section id="as1" n={1} title="About you" state={sec(1)} summary={v.name} onEdit={() => goto(1)}>
        <div className="fk-grid">
          <Field id="name" label="Full name" error={tried ? err.name : ""}><input id="name" value={v.name} onChange={(e) => set("name", e.target.value)} maxLength={80} autoComplete="name" /></Field>
          <Field id="email" label="Email" error={tried ? err.email : ""} hint="We email you here when your check is verified."><input id="email" type="email" value={v.email} onChange={(e) => set("email", e.target.value)} maxLength={200} autoComplete="email" /></Field>
          <Field id="school" label="School or university"><input id="school" value={v.school} onChange={(e) => set("school", e.target.value)} maxLength={120} /></Field>
          <Field id="ibScore" label="IB score out of 45 (optional)" error={tried ? err.score : ""} hint="Leave blank if you don’t have one yet."><input id="ibScore" inputMode="decimal" value={v.ibScore} onChange={(e) => set("ibScore", e.target.value)} maxLength={5} /></Field>
          <Field id="atar" label="Notional ATAR (optional)" error={tried ? err.atar : ""} hint="Only if you have one, for example 99.8."><input id="atar" inputMode="decimal" value={v.atar} onChange={(e) => set("atar", e.target.value)} maxLength={5} /></Field>
        </div>
        <div className="fk-next"><button type="button" className="btn" onClick={() => next(1)}>Continue</button></div>
      </Section>

      <Section id="as2" n={2} title="Subjects you can tutor" state={sec(2)} summary={condense(allSubjects).slice(0, 2).join(", ") + (condense(allSubjects).length > 2 ? ` +${condense(allSubjects).length - 2}` : "")} onEdit={() => goto(2)}>
        <p className="fk-hint" style={{ margin: 0 }}>For each subject, choose the highest level you studied. If you did HL you can tutor HL and SL. If you did SL you can tutor SL only. Maths AA and AI each have SL and HL.</p>
        {courses.length > 0 && <LevelRows courses={courses} value={v.levels} onChange={(l) => setV((o) => ({ ...o, levels: l }))} />}
        <Field id="other" label={courses.length ? "Something else? (separate with commas)" : "Subjects, separated by commas"} hint={`Write the level too, for example ${CURRICULUM} Economics HL. We add “${CURRICULUM}” for you if you leave it out.`}><input id="other" value={v.other} onChange={(e) => set("other", e.target.value)} placeholder="IB Economics HL, IB Psychology SL" maxLength={200} /></Field>
        {tried && err.subjects && <p className="fk-err" role="alert">{err.subjects}</p>}
        <div className="fk-next">
          <button type="button" className="btn" onClick={() => next(2)}>Continue</button>
          <button type="button" className="btn quiet" onClick={() => goto(1)}>Back</button>
        </div>
      </Section>

      <Section id="as3" n={3} title="Your profile" state={sec(3)} summary={v.bio.trim().slice(0, 40) + (v.bio.trim().length > 40 ? "…" : "")} onEdit={() => goto(3)}>
        <Field id="bio" label="Short bio (shown on your profile)" error={tried ? err.bio : ""} hint={`${v.bio.trim().length}/1000. Say what you study, what you scored, and how you like to teach.`}>
          <textarea id="bio" rows={6} maxLength={1000} value={v.bio} onChange={(e) => set("bio", e.target.value)} />
        </Field>
        <Field id="photo" label="Profile picture (optional)" error={photoErr} hint="A clear photo of your face. It shows on your tutor page instead of your initials.">
          <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
            <div className="avatar" style={{ width: 72, height: 72, fontSize: 26 }}>
              {v.photo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={v.photo} alt="Your picture" /> : (v.name.trim()[0] || "?").toUpperCase()}
            </div>
            <input id="photo" type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusy} onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ""; }} style={{ maxWidth: 240 }} />
            {photoBusy && <span className="muted">Uploading…</span>}
            {v.photo && !photoBusy && <button type="button" className="btn small quiet" onClick={() => set("photo", "")}>Remove</button>}
          </div>
        </Field>
        <div className="fk-next">
          <button type="button" className="btn" onClick={() => next(3)}>Continue</button>
          <button type="button" className="btn quiet" onClick={() => goto(2)}>Back</button>
        </div>
      </Section>

      <Section id="as4" n={4} title="Working with Children Check" state={sec(4)} summary="" onEdit={() => goto(4)}>
        <Field id="wwcc" label="Card number" error={tried ? err.wwcc : ""} hint="Only we see this. We check it on the Service Victoria status checker."><input id="wwcc" value={v.wwcc} onChange={(e) => set("wwcc", e.target.value)} maxLength={20} autoComplete="off" /></Field>
        {/* Honeypot: real people never see or fill this. */}
        <div style={{ position: "absolute", left: "-9999px" }} aria-hidden="true">
          <label htmlFor="website">Leave this empty<input id="website" name="website" tabIndex={-1} autoComplete="off" /></label>
        </div>
        <div className={"fk-field" + (tried && err.agree ? " bad" : "")}>
          <label htmlFor="agree" style={{ display: "flex", flexDirection: "row", alignItems: "flex-start", gap: 10, fontWeight: 400 }}>
            <input id="agree" type="checkbox" checked={v.agree} onChange={(e) => set("agree", e.target.checked)} style={{ marginTop: 5, width: 18, height: 18 }} />
            <span>I have read the <Link href="/privacy">privacy policy</Link> and agree to my details being stored so my application can be assessed.</span>
          </label>
          {tried && err.agree && <p className="fk-err" role="alert">{err.agree}</p>}
        </div>
        {error && <div className="error" role="alert">{error}</div>}
        <div className="fk-next">
          <button className="btn lg" type="submit" disabled={busy}>{busy ? "Sending…" : "Send application"}</button>
          <button type="button" className="btn quiet" onClick={() => goto(3)}>Back</button>
        </div>
      </Section>
    </form>
  );
}
