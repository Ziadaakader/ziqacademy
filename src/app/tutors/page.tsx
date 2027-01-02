import type { Metadata } from "next";
import Link from "next/link";
import Backdrop from "@/components/Backdrop";
import { db, PUBLIC_TUTOR_COLUMNS, Tutor } from "@/lib/supabase";
import { dollars, initials, priceFor } from "@/lib/format";
import { getContent } from "@/lib/content";
import { fmtNum } from "@/lib/cms";
import { teachesSubject } from "@/lib/subjectmatch";
import { condense, type Level } from "@/lib/levels";

export const metadata: Metadata = {
  title: "IB tutors",
  description: "Compare ZIQ Academy's IB tutors by subject. Every tutor has a verified Working with Children Check and a free trial lesson.",
};
export const dynamic = "force-dynamic";

type Search = { subject?: string; mode?: string; level?: string };

export default async function Tutors({ searchParams }: { searchParams: Search }) {
  let all: Tutor[] = [];
  let failed = false;
  try {
    const { data, error } = await db().from("tutors").select(PUBLIC_TUTOR_COLUMNS).eq("visible", true).eq("wwcc_status", "verified").order("created_at", { ascending: true });
    if (error) failed = true;
    all = (data ?? []) as Tutor[];
  } catch { failed = true; }

  let subjectNames: string[] = [];
  try { subjectNames = (await getContent("published")).subjects.map((s) => s.name).filter(Boolean); } catch {}

  const subject = subjectNames.includes(searchParams.subject || "") ? (searchParams.subject as string) : "";
  const mode = searchParams.mode === "online" || searchParams.mode === "inperson" ? searchParams.mode : "";
  const level: Level | "" = subject && (searchParams.level === "SL" || searchParams.level === "HL") ? (searchParams.level as Level) : "";
  const list = all.filter((t) => (!subject || teachesSubject(t.subjects, subject, level)) && (mode !== "online" || t.offers_online) && (mode !== "inperson" || !!t.areas));
  const q = (o: Search) => { const p = new URLSearchParams(); if (o.subject) p.set("subject", o.subject); if (o.subject && o.level) p.set("level", o.level); if (o.mode) p.set("mode", o.mode); const s = p.toString(); return "/tutors" + (s ? "?" + s : ""); };
  const bestScore = all.reduce((m, t) => Math.max(m, t.ib_score ?? 0), 0);

  return (
    <div className="ui">
      <Backdrop />
      <header className="td-hero">
        <div className="wrap">
          <nav className="td-crumb" aria-label="Breadcrumb"><Link href="/">ZIQ Academy</Link> / <span>Tutors</span></nav>
          <h1>{subject ? `IB ${subject}${level ? ` ${level}` : ""} tutors` : "IB tutors"}, online across Australia</h1>
          <p>Compare profiles and hourly rates, then book a free trial lesson with the tutor you like. Every tutor here has a Working with Children Check that we have verified.</p>
          <div className="td-badges">
            {bestScore > 0 && <span><b>{fmtNum(bestScore)}</b> top IB score</span>}
            <span><b>Free</b> trial lesson</span>
            <span><b>Verified</b> Working with Children Check</span>
          </div>
        </div>
      </header>

      <main className="wrap td-main">
        <form className="td-filters glass" method="get" action="/tutors" aria-label="Filter tutors">
          <label htmlFor="td-subject">Subject
            <select id="td-subject" name="subject" defaultValue={subject}>
              <option value="">All subjects</option>
              {subjectNames.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label htmlFor="td-level">Level
            <select id="td-level" name="level" defaultValue={level}>
              <option value="">SL or HL</option>
              <option value="SL">SL</option>
              <option value="HL">HL</option>
            </select>
          </label>
          <label htmlFor="td-mode">Lessons
            <select id="td-mode" name="mode" defaultValue={mode}>
              <option value="">Online or in person</option>
              <option value="online">Online</option>
              <option value="inperson">In person</option>
            </select>
          </label>
          <button className="btn" type="submit">Show tutors</button>
        </form>

        <div className="td-count">
          <h2>{list.length} {list.length === 1 ? "tutor matches" : "tutors match"}</h2>
          {(subject || mode) && (
            <div className="td-active">
              <span className="muted">Filtering by</span>
              {subject && <Link className="td-tag" href={q({ mode })}>{subject} <i aria-label="Remove">×</i></Link>}
              {level && <Link className="td-tag" href={q({ subject, mode })}>{level} <i aria-label="Remove">×</i></Link>}
              {mode && <Link className="td-tag" href={q({ subject, level })}>{mode === "online" ? "Online" : "In person"} <i aria-label="Remove">×</i></Link>}
            </div>
          )}
        </div>

        {failed && <p className="error" role="alert">Could not load tutors. Try again shortly.</p>}
        {!failed && list.length === 0 && (
          <div className="td-empty glass">
            <b>No tutor is listed for that yet.</b>
            <span className="muted">We are always adding tutors. Book a free trial and tell us what you need, and we will tell you honestly if we can help.</span>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link className="btn" href="/book/free">Book a free trial</Link>
              {(subject || mode) && <Link className="btn ghost" href="/tutors">Clear filters</Link>}
            </div>
          </div>
        )}

        <div className="td-grid">
          {list.map((t) => {
            const first = t.name.split(" ")[0];
            return (
              <article className="td-card glass" key={t.id}>
                <div className="td-head">
                  <div className="td-photo" aria-hidden={t.photo_url ? undefined : "true"}>
                    {t.photo_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={t.photo_url} alt={t.name} loading="lazy" /> : <span>{initials(t.name)}</span>}
                  </div>
                  <div className="td-id">
                    <div className="td-name"><h3>{t.name}</h3><span className="td-ok" title="Working with Children Check verified">✔ WWCC</span></div>
                    {t.ib_score != null && <div className="td-score">IB {fmtNum(t.ib_score)}{t.atar_equivalent != null ? ` · Notional ATAR ${fmtNum(t.atar_equivalent)}` : ""}</div>}
                    <span className="td-price">{dollars(t.rate_cents_per_hour)}/hr</span>
                    <div className="td-free">Free 30-min trial lesson</div>
                  </div>
                  <div className="td-cta">
                    <span className="td-open">Accepting new students</span>
                    <Link href={`/tutors/${t.slug}`} className="btn">View {first}’s profile</Link>
                  </div>
                </div>
                {t.headline && <p className="td-line">{t.headline}</p>}
                <dl className="td-facts">
                  <div><dt>Subjects</dt><dd>{condense(t.subjects).slice(0, 4).join(", ")}{condense(t.subjects).length > 4 ? ` +${condense(t.subjects).length - 4} more` : ""}</dd></div>
                  {t.school && <div><dt>School</dt><dd>{t.school}</dd></div>}
                  <div><dt>Lessons</dt><dd>{[t.offers_online ? "Online" : "", t.areas ? `In person: ${t.areas}` : ""].filter(Boolean).join(" · ") || "Online"}</dd></div>
                  <div><dt>From</dt><dd>{dollars(priceFor(t.rate_cents_per_hour, 30))} / 30 min</dd></div>
                </dl>
              </article>
            );
          })}
        </div>
      </main>
    </div>
  );
}
