import type { Metadata } from "next";
import Link from "next/link";
import Backdrop from "@/components/Backdrop";
import AdminShell, { type Tab } from "@/app/admin/AdminShell";
import Avatar from "@/components/Avatar";
import SignIn from "./SignIn";
import { currentTutor } from "@/lib/tutorAuth";
import { db } from "@/lib/supabase";
import { dollars } from "@/lib/format";
import { getContent } from "@/lib/content";
import { fmtNum } from "@/lib/cms";
import LevelRows from "@/components/LevelRows";
import { coursesFrom, picksFromSaved } from "@/lib/levels";

export const metadata: Metadata = { title: "Tutor portal", robots: { index: false } };
export const dynamic = "force-dynamic";

type B = { id: string; student_name: string; student_email: string; minutes: number; amount_cents: number; status: string; created_at: string; paid_at: string | null };
const TZ = "Australia/Melbourne";
const day = (d: string | Date) => new Date(d).toLocaleDateString("en-AU", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", year: "numeric" });
const weekOf = (d: Date) => Math.floor(((d.getTime() + 11 * 3600_000) / 86_400_000 + 3) / 7);

const FLASH: Record<string, { ok: boolean; text: string }> = {
  saved: { ok: true, text: "Saved. Your profile is updated." },
  scores: { ok: true, text: "Saved. Your new scores are sent to ZIQ to approve. Your profile keeps the old ones until then." },
  scorefail: { ok: false, text: "Your other changes are saved, but the score change could not be sent. Try again in a moment, or email ZIQ." },
  badib: { ok: false, text: "IB score must be from 24 to 45 (decimals like 44.75 are fine), or left blank. Nothing was saved." },
  badatar: { ok: false, text: "Notional ATAR must be from 0 to 99.95 (for example 99.8), or left blank. Nothing was saved." },
  badphoto: { ok: false, text: "Use a JPG, PNG or WebP picture. Nothing was saved." },
  bigphoto: { ok: false, text: "The picture must be under 4 MB. Nothing was saved." },
  uploadfail: { ok: false, text: "The picture could not be uploaded. Try again." },
  savefail: { ok: false, text: "Could not save. Try again." },
};

export default async function Portal({ searchParams }: { searchParams: { signin?: string; m?: string } }) {
  let tutor = null;
  try { tutor = await currentTutor(); } catch { tutor = null; }
  if (!tutor) {
    return (<div className="ui"><Backdrop /><SignIn expired={searchParams.signin === "expired"} /></div>);
  }

  const { data } = await db()
    .from("bookings")
    .select("id, student_name, student_email, minutes, amount_cents, status, created_at, paid_at")
    .eq("tutor_id", tutor.id)
    .order("created_at", { ascending: false })
    .limit(200);
  const bookings = (data ?? []) as B[];
  const paid = bookings.filter((b) => b.status === "paid");
  const pending = bookings.filter((b) => b.status === "pending");
  const since = Date.now() - 7 * 86_400_000;
  const week = paid.filter((b) => new Date(b.paid_at || b.created_at).getTime() >= since);
  const weekMin = week.reduce((s, b) => s + b.minutes, 0);
  const weekCents = week.reduce((s, b) => s + b.amount_cents, 0);

  // Lessons completed = lessons that were booked and paid. Streak = weeks in a row with at least one.
  const lessons = paid.length;
  const weeks = new Set(paid.map((b) => weekOf(new Date(b.paid_at || b.created_at))));
  let w = weekOf(new Date()); if (!weeks.has(w)) w -= 1;
  let streak = 0; while (weeks.has(w)) { streak++; w--; }

  let courses: ReturnType<typeof coursesFrom> = [];
  try { courses = coursesFrom((await getContent("published")).subjects); } catch {}
  // A score change the tutor asked for that is still waiting for ZIQ. Needs supabase/tutor_scores.sql to have been run.
  let pendingScores = null as { ib_score: number | null; atar: number | null } | null;
  try {
    const { data: rq } = await db().from("tutor_score_requests").select("ib_score, atar").eq("tutor_id", tutor.id).eq("status", "pending").order("created_at", { ascending: false }).limit(1).maybeSingle();
    pendingScores = (rq as typeof pendingScores) ?? null;
  } catch {}

  const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  const first = tutor.name.split(" ")[0];
  const todayStr = new Date().toLocaleDateString("en-AU", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
  const todo: { text: React.ReactNode }[] = [];
  if (tutor.wwcc_status === "pending") todo.push({ text: <><b>Your Working with Children Check is being verified.</b> You appear on the tutor list as soon as it is.</> });
  if (tutor.wwcc_status === "rejected") todo.push({ text: <><b>We could not verify your Working with Children Check.</b> Reply to our email or contact us so we can sort it out.</> });
  if (pendingScores) todo.push({ text: <><b>Your new scores are waiting for approval.</b> Your profile shows the old ones until ZIQ approves the change.</> });
  if (!tutor.photo_url) todo.push({ text: <><b>Add a profile picture.</b> Families choose tutors they can see. <a data-go="profile" href="#profile">Add one</a></> });
  if (!tutor.bio) todo.push({ text: <><b>Write a short bio.</b> Two or three sentences about how you teach. <a data-go="profile" href="#profile">Write it</a></> });
  if (pending.length) todo.push({ text: <><b>{pending.length} booking{pending.length === 1 ? " is" : "s are"} waiting for payment.</b> You will see {pending.length === 1 ? "it" : "them"} turn to paid here.</> });

  const bookingRows = (list: B[]) => list.length === 0 ? (
    <p className="muted" style={{ margin: 0 }}>No bookings yet. When a family books and pays through your profile, it shows here.</p>
  ) : (
    <div className="pt-list">
      {list.map((b) => (
        <div className="pt-row" key={b.id}>
          <div className="pt-dot" aria-hidden="true">{(b.student_name[0] || "?").toUpperCase()}</div>
          <div style={{ minWidth: 0 }}>
            <b>{b.student_name}</b>
            <div className="muted" style={{ fontSize: 13 }}>{b.student_email} · {b.minutes} min · booked {day(b.created_at)}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <b>{dollars(b.amount_cents)}</b>
            <div><span className={"pt-pill " + b.status}>{b.status === "paid" ? "Paid" : b.status === "pending" ? "Waiting for payment" : "Cancelled"}</span></div>
          </div>
        </div>
      ))}
    </div>
  );

  const saved = picksFromSaved(tutor.subjects, courses);

  const overview = (
    <>
      <div className="pt-top">
        <div className="pt-card pt-welcome">
          <div className="muted" style={{ fontWeight: 600 }}>{todayStr}</div>
          <h2 className="pt-hi">Welcome back, <span>{first}</span></h2>
          <div className="pt-who">
            <Avatar name={tutor.name} photo={tutor.photo_url} size={64} />
            <div style={{ minWidth: 0 }}>
              <b style={{ fontSize: 18 }}>{tutor.name}</b>
              <div>{tutor.wwcc_status === "verified" ? <Link href={`/tutors/${tutor.slug}`} target="_blank">View your public profile ↗</Link> : <span className="muted">Not public yet</span>}</div>
            </div>
            <form method="post" action="/api/portal/profile" className="pt-avail">
              <input type="hidden" name="action" value="available" />
              <span className={tutor.visible ? "on" : ""}>{tutor.visible ? "Available for requests" : "Not taking new students"}</span>
              <button className={"pt-switch" + (tutor.visible ? " on" : "")} name="visible" value={tutor.visible ? "0" : "1"} aria-label={tutor.visible ? "Turn off availability" : "Turn on availability"} type="submit"><i /></button>
            </form>
          </div>
          <div className="pt-actions">
            <a className="btn" data-go="profile" href="#profile">Edit profile</a>
            <a className="btn ghost" data-go="bookings" href="#bookings">See bookings</a>
          </div>
          <div className="pt-week">
            <div className="muted" style={{ fontWeight: 700, fontSize: 12, letterSpacing: ".06em", textTransform: "uppercase" }}>Last 7 days</div>
            <div className="pt-stats">
              <div className="t1"><b>{week.length}</b><span>Lessons</span></div>
              <div className="t2"><b>{fmtNum(weekMin / 60)}</b><span>Hours booked</span></div>
              <div className="t3"><b>{dollars(weekCents)}</b><span>Paid by families</span></div>
              <div className="t4"><b>{pending.length}</b><span>Waiting for payment</span></div>
            </div>
          </div>
        </div>

        <div className="pt-score">
          <div className="pt-kicker">Lessons completed</div>
          <div className="pt-big">{lessons}<small> {lessons === 1 ? "lesson" : "lessons"}</small></div>
          <div style={{ opacity: .85 }}>booked and paid through ZIQ</div>
          <div className="pt-mini">
            <div><b>{streak} {streak === 1 ? "week" : "weeks"}</b><span>Lesson streak</span></div>
            <div><b>{dollars(paid.reduce((s, b) => s + b.amount_cents, 0))}</b><span>Paid in total</span></div>
          </div>
        </div>
      </div>

      <div className="pt-card pt-accent2">
        <h3>Needs you now</h3>
        {todo.length === 0 ? (
          <p style={{ margin: 0 }}><span className="pt-tick" aria-hidden="true">✓</span> <b>All caught up.</b> <span className="muted">New bookings and anything you need to do will show here.</span></p>
        ) : (
          <ul className="pt-todo">{todo.map((t, i) => <li key={i}>{t.text}</li>)}</ul>
        )}
      </div>

      <div className="pt-card pt-accent3">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
          <h3>Recent bookings</h3>
          <a data-go="bookings" href="#bookings" style={{ fontWeight: 600 }}>All bookings ›</a>
        </div>
        {bookingRows(bookings.slice(0, 5))}
      </div>
    </>
  );

  const bookingsTab = (
    <>
      <div className="cp-head"><h2>Bookings</h2><p>Every lesson a family has booked with you through ZIQ. Payment is taken when they book.</p></div>
      <div className="pt-card pt-accent3">{bookingRows(bookings)}</div>
    </>
  );

  const flash = searchParams.m ? FLASH[searchParams.m] : undefined;
  const profileTab = (
    <>
      {flash && <div className={"pt-flash " + (flash.ok ? "ok" : "bad")} role="status">{flash.text}</div>}
      <div className="cp-head"><h2>Your profile</h2><p>This is what families see on your public page. Your hourly rate ({dollars(tutor.rate_cents_per_hour)}) is set by ZIQ, so email us if it needs to change. If you change your scores, ZIQ checks them before they show on your public profile.</p></div>
      <form className="pt-card pt-form" method="post" action="/api/portal/profile" encType="multipart/form-data">
        <input type="hidden" name="action" value="save" />
        <div className="pt-photo">
          <Avatar name={tutor.name} photo={tutor.photo_url} size={88} />
          <div style={{ display: "grid", gap: 6 }}>
            <label htmlFor="pt-photo" style={{ fontWeight: 600 }}>Profile picture</label>
            <input id="pt-photo" type="file" name="photo" accept="image/jpeg,image/png,image/webp" />
            <span className="muted" style={{ fontSize: 13 }}>A clear photo of your face. JPG, PNG or WebP under 4 MB.</span>
          </div>
        </div>
        <label htmlFor="pt-headline">One line about you<input id="pt-headline" name="headline" maxLength={140} defaultValue={tutor.headline ?? ""} placeholder="Studied Mathematics AA HL and Physics HL" /></label>
        <label htmlFor="pt-bio">About you<textarea id="pt-bio" name="bio" rows={6} maxLength={1500} defaultValue={tutor.bio ?? ""} placeholder="How you teach, what you studied, what a first lesson looks like." /></label>
        <div className="pt-two">
          <label htmlFor="pt-school">School<input id="pt-school" name="school" maxLength={120} defaultValue={tutor.school ?? ""} /></label>
          <label htmlFor="pt-areas">Where you teach in person<input id="pt-areas" name="areas" maxLength={120} defaultValue={tutor.areas ?? ""} placeholder="Melbourne's northern suburbs" /></label>
        </div>
        <label className="pt-check" htmlFor="pt-online"><input id="pt-online" type="checkbox" name="offers_online" defaultChecked={tutor.offers_online} /> I teach online</label>
        <fieldset className="pt-subjects">
          <legend>Your scores</legend>
          <div className="pt-two">
            <label htmlFor="pt-ib">IB score out of 45<input id="pt-ib" name="ib_score" inputMode="decimal" maxLength={6} defaultValue={pendingScores ? (pendingScores.ib_score ?? "") : (tutor.ib_score ?? "")} placeholder="44.75" /></label>
            <label htmlFor="pt-atar">Notional ATAR (optional)<input id="pt-atar" name="atar" inputMode="decimal" maxLength={6} defaultValue={pendingScores ? (pendingScores.atar ?? "") : (tutor.atar_equivalent ?? "")} placeholder="99.8" /></label>
          </div>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            {pendingScores
              ? <>Waiting for approval. Your profile still shows IB {tutor.ib_score ?? "not set"} and ATAR {tutor.atar_equivalent ?? "not set"} until ZIQ approves the change.</>
              : <>Changing either one sends it to ZIQ to approve. Until then your profile keeps showing the current numbers.</>}
          </p>
        </fieldset>
        <fieldset className="pt-subjects">
          <legend>Subjects you teach</legend>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>Choose the highest level you studied. HL lets you teach HL and SL. SL lets you teach SL only.</p>
          {courses.length > 0 && <LevelRows courses={courses} name="lvl" defaultValue={saved.levels} />}
          <label htmlFor="pt-other">Other subjects, separated by commas<input id="pt-other" name="other_subjects" maxLength={200} defaultValue={saved.other.join(", ")} placeholder="IB Economics HL, IB Psychology SL" /></label>
        </fieldset>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button className="btn" type="submit">Save profile</button>
          {tutor.photo_url && <button className="btn quiet" type="submit" name="action" value="remove-photo" formNoValidate>Remove picture</button>}
        </div>
      </form>
    </>
  );

  const tabs: Tab[] = [
    { id: "overview", label: "Overview", icon: "home", count: todo.length || undefined, calm: true, node: overview },
    { id: "bookings", label: "Bookings", icon: "cal", count: pending.length || undefined, calm: true, node: bookingsTab },
    { id: "profile", label: "Profile", icon: "user", node: profileTab },
  ];

  return (
    <div className="ui">
      <Backdrop />
      <AdminShell
        tabs={tabs}
        title="Tutor portal"
        footer={
          <form method="post" action="/api/portal/logout" style={{ display: "grid", gap: 8 }}>
            {contact && <a className="btn small ghost" href={`mailto:${contact}`}>Email ZIQ</a>}
            <button className="btn small quiet" type="submit">Sign out</button>
          </form>
        }
      />
    </div>
  );
}
