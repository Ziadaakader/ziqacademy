import { isAdmin } from "@/lib/admin";
import { subjectOptions, ibLabel } from "@/lib/subjectmatch";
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

export const metadata: Metadata = { title: "Tutor portal", robots: { index: false } };
export const dynamic = "force-dynamic";

type B = { id: string; subject: string | null; completed_at: string | null; student_name: string; student_email: string; minutes: number; amount_cents: number; status: string; created_at: string; paid_at: string | null };
const TZ = "Australia/Melbourne";
const day = (d: string | Date) => new Date(d).toLocaleDateString("en-AU", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", year: "numeric" });
export default async function Portal({ searchParams }: { searchParams: { signin?: string } }) {
  let tutor = null;
  try { tutor = await currentTutor(); } catch { tutor = null; }
  if (!tutor) {
    return (<div className="ui"><Backdrop /><SignIn expired={searchParams.signin === "expired"} /></div>);
  }

  const { data } = await db()
    .from("bookings")
    .select("id, subject, completed_at, student_name, student_email, minutes, amount_cents, status, created_at, paid_at")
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

  const { count: lessons } = await db().from("bookings").select("id", { count: "exact", head: true })
    .eq("tutor_id", tutor.id).not("completed_at", "is", null);
  const { data: requests, error: requestError } = await db().from("tutor_changes")
    .select("kind, ib_score, atar_equivalent, subjects").eq("tutor_id", tutor.id);
  const scores = requests?.find(r => r.kind === "scores");
  const pendingSubjects = requests?.find(r => r.kind === "subjects");
  const adminView = isAdmin() && process.env.ADMIN_TUTOR_ID === tutor.id;

  let subjectNames: string[] = [];
  try { subjectNames = subjectOptions((await getContent("published")).subjects.map(s => s.name)); } catch {}

  const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  const first = tutor.name.split(" ")[0];
  const todayStr = new Date().toLocaleDateString("en-AU", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
  const todo: { text: React.ReactNode }[] = [];
  if (tutor.wwcc_status === "pending") todo.push({ text: <><b>Your Working with Children Check is being verified.</b> You appear on the tutor list as soon as it is.</> });
  if (tutor.wwcc_status === "rejected") todo.push({ text: <><b>We could not verify your Working with Children Check.</b> Reply to our email or contact us so we can sort it out.</> });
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
            <div className="muted" style={{ fontSize: 13 }}>{b.subject && <>{b.subject} · </>}{b.student_email} · {b.minutes} min · booked {day(b.created_at)}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <b>{dollars(b.amount_cents)}</b>
            <div><span className={"pt-pill " + b.status}>{b.completed_at ? "Completed" : b.status === "paid" ? "Paid" : b.status === "pending" ? "Waiting for payment" : "Cancelled"}</span></div>
          </div>
        </div>
      ))}
    </div>
  );

  const knownSubjects = tutor.subjects.map(ibLabel).filter((s) => subjectNames.includes(s));
  const otherSubjects = tutor.subjects.map(ibLabel).filter((s) => !subjectNames.includes(s));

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
              <button disabled={tutor.wwcc_status !== "verified"} className={"pt-switch" + (tutor.visible ? " on" : "")} name="visible" value={tutor.visible ? "0" : "1"} aria-label={tutor.visible ? "Turn off availability" : "Turn on availability"} type="submit"><i /></button>
            </form>
          </div>
          <div className="pt-actions">
            <a className="btn" data-go="profile" href="#profile">Edit profile</a>
            <a className="btn ghost" data-go="bookings" href="#bookings">See bookings</a>
          </div>
          <div className="pt-week">
            <div className="muted" style={{ fontWeight: 700, fontSize: 12, letterSpacing: ".06em", textTransform: "uppercase" }}>Last 7 days</div>
            <div className="pt-stats">
              <div className="t1"><b>{week.length}</b><span>Paid bookings</span></div>
              <div className="t2"><b>{fmtNum(weekMin / 60)}</b><span>Hours booked</span></div>
              <div className="t3"><b>{dollars(weekCents)}</b><span>Paid by families</span></div>
              <div className="t4"><b>{pending.length}</b><span>Waiting for payment</span></div>
            </div>
          </div>
        </div>

        <div className="pt-score">
          <div className="pt-kicker">Lessons completed</div>
          <div className="pt-big">{lessons ?? "Unavailable"}</div>
          <div>All bookings confirmed as taught by ZIQ.</div>
          <div className="pt-mini">
            <div><b>{dollars(paid.reduce((s, b) => s + b.amount_cents, 0))}</b><span>Paid across displayed bookings</span></div>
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

  const profileTab = (
    <>
      <div className="cp-head"><h2>Your profile</h2><p>This is what families see on your public page. Email ZIQ about your hourly rate ({dollars(tutor.rate_cents_per_hour)}). Score and subject changes need admin approval.</p></div>
      <form className="pt-card pt-form" method="post" action="/api/portal/profile" encType="multipart/form-data">

        <div className="pt-photo">
          <Avatar name={tutor.name} photo={tutor.photo_url} size={88} />
          <div style={{ display: "grid", gap: 6 }}>
            <label htmlFor="pt-photo" style={{ fontWeight: 600 }}>Profile picture</label>
            <input id="pt-photo" type="file" name="photo" accept="image/jpeg,image/png,image/webp" />
            <span className="muted" style={{ fontSize: 13 }}>A clear photo of your face. JPG, PNG or WebP under 4 MB.</span>
          </div>
        </div>
        <label htmlFor="pt-headline">One line about you<input id="pt-headline" name="headline" maxLength={140} defaultValue={tutor.headline ?? ""} placeholder="How you help students prepare for exams" /></label>
        <label htmlFor="pt-bio">About you<textarea id="pt-bio" name="bio" rows={6} maxLength={1500} defaultValue={tutor.bio ?? ""} placeholder="How you teach, what you studied, what a first lesson looks like." /></label>
        <div className="pt-two">
          <label htmlFor="pt-school">School<input id="pt-school" name="school" maxLength={120} defaultValue={tutor.school ?? ""} /></label>
          <label htmlFor="pt-areas">Where you teach in person<input id="pt-areas" name="areas" maxLength={120} defaultValue={tutor.areas ?? ""} placeholder="Melbourne's northern suburbs" /></label>
        </div>
        <label className="pt-check" htmlFor="pt-online"><input id="pt-online" type="checkbox" name="offers_online" defaultChecked={tutor.offers_online} /> I teach online</label>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button className="btn" type="submit">Save profile</button>
          {tutor.photo_url && <button className="btn quiet" type="submit" name="action" value="remove-photo" formNoValidate>Remove picture</button>}
        </div>
      </form>
      {requestError && <p role="alert">Could not load pending changes.</p>}
      <form className="pt-card pt-form" method="post" action="/api/portal/profile">
        <h3>Academic scores</h3>
        <p>Current IB {tutor.ib_score ?? "—"} · Notional ATAR {tutor.atar_equivalent ?? "—"}</p>
        {scores ? <p role="status">Pending approval · IB {scores.ib_score ?? "—"} · ATAR {scores.atar_equivalent ?? "—"}</p> : <>
          <div className="pt-two">
            <label>IB score<input name="ib" type="number" min="24" max="45" step="0.25" defaultValue={tutor.ib_score ?? ""} /></label>
            <label>Notional ATAR<input name="atar" type="number" min="0" max="99.95" step="0.01" defaultValue={tutor.atar_equivalent ?? ""} /></label>
          </div>
          <span>Leave a field empty to request removal of that score.</span>
          <button className="btn" name="action" value="scores">Request score change</button>
        </>}
      </form>
      <form className="pt-card pt-form" method="post" action="/api/portal/profile">
        {pendingSubjects ? <p role="status">Subjects pending approval · {pendingSubjects.subjects.join(", ")}</p> : <>
        <p>Select the highest level you studied. HL includes SL. Update any older entries without a level.</p>
        <fieldset className="pt-subjects">
          <legend>Subjects you teach</legend>
          <div>
            {subjectNames.map((s) => (
              <label key={s} className="pt-check"><input type="checkbox" name="subjects" value={s} defaultChecked={knownSubjects.includes(s)} /> {s}</label>
            ))}
          </div>
          <label htmlFor="pt-other">Other subjects with SL or HL, separated by commas<input id="pt-other" name="other_subjects" maxLength={200} defaultValue={otherSubjects.join(", ")} placeholder="Maths AA SL, English A HL" /></label>
        </fieldset>
        <button className="btn" name="action" value="subjects">Request subject change</button>
        </>}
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
        footer={adminView ? <a className="btn small ghost" href="/admin">Back to admin</a> :
          <form method="post" action="/api/portal/logout" style={{ display: "grid", gap: 8 }}>
            {contact && <a className="btn small ghost" href={`mailto:${contact}`}>Email ZIQ</a>}
            <button className="btn small quiet" type="submit">Sign out</button>
          </form>
        }
      />
    </div>
  );
}
