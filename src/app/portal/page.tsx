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

type B = { id: string; student_name: string; student_email: string; minutes: number; amount_cents: number; status: string; created_at: string; paid_at: string | null };
const TZ = "Australia/Melbourne";
const day = (d: string | Date) => new Date(d).toLocaleDateString("en-AU", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", year: "numeric" });
const weekOf = (d: Date) => Math.floor(((d.getTime() + 11 * 3600_000) / 86_400_000 + 3) / 7);

export default async function Portal({ searchParams }: { searchParams: { signin?: string } }) {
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

  // Progress: lifetime paid lessons towards the next milestone, and how many weeks in a row had a lesson.
  const lessons = paid.length;
  const next = [5, 10, 25, 50, 100, 250].find((m) => m > lessons) ?? lessons + 50;
  const prev = [0, 5, 10, 25, 50, 100, 250].filter((m) => m <= lessons).pop() ?? 0;
  const weeks = new Set(paid.map((b) => weekOf(new Date(b.paid_at || b.created_at))));
  let w = weekOf(new Date()); if (!weeks.has(w)) w -= 1;
  let streak = 0; while (weeks.has(w)) { streak++; w--; }

  let subjectNames: string[] = [];
  try { subjectNames = (await getContent("published")).subjects.map((s) => s.name).filter(Boolean); } catch {}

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

  const knownSubjects = tutor.subjects.filter((s) => subjectNames.includes(s));
  const otherSubjects = tutor.subjects.filter((s) => !subjectNames.includes(s));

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
          <div className="pt-kicker">Your progress</div>
          <div className="pt-big">{lessons}<small> {lessons === 1 ? "lesson" : "lessons"}</small></div>
          <div style={{ opacity: .85 }}>booked and paid through ZIQ</div>
          <div className="pt-bar" role="progressbar" aria-valuemin={prev} aria-valuemax={next} aria-valuenow={lessons}><i style={{ width: `${Math.min(100, Math.round(((lessons - prev) / (next - prev)) * 100))}%` }} /></div>
          <div>{next - lessons} more {next - lessons === 1 ? "lesson" : "lessons"} to reach {next}</div>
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

  const profileTab = (
    <>
      <div className="cp-head"><h2>Your profile</h2><p>This is what families see on your public page. Your hourly rate ({dollars(tutor.rate_cents_per_hour)}) and your IB score are set by ZIQ, so email us if either needs to change.</p></div>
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
        <label htmlFor="pt-headline">One line about you<input id="pt-headline" name="headline" maxLength={140} defaultValue={tutor.headline ?? ""} placeholder="IB 44.75 · studied Maths AA HL and Physics HL" /></label>
        <label htmlFor="pt-bio">About you<textarea id="pt-bio" name="bio" rows={6} maxLength={1500} defaultValue={tutor.bio ?? ""} placeholder="How you teach, what you studied, what a first lesson looks like." /></label>
        <div className="pt-two">
          <label htmlFor="pt-school">School<input id="pt-school" name="school" maxLength={120} defaultValue={tutor.school ?? ""} /></label>
          <label htmlFor="pt-areas">Where you teach in person<input id="pt-areas" name="areas" maxLength={120} defaultValue={tutor.areas ?? ""} placeholder="Melbourne's northern suburbs" /></label>
        </div>
        <label className="pt-check" htmlFor="pt-online"><input id="pt-online" type="checkbox" name="offers_online" defaultChecked={tutor.offers_online} /> I teach online</label>
        <fieldset className="pt-subjects">
          <legend>Subjects you teach</legend>
          <div>
            {subjectNames.map((s) => (
              <label key={s} className="pt-check"><input type="checkbox" name="subjects" value={s} defaultChecked={knownSubjects.includes(s)} /> {s}</label>
            ))}
          </div>
          <label htmlFor="pt-other">Other subjects or levels, separated by commas<input id="pt-other" name="other_subjects" maxLength={200} defaultValue={otherSubjects.join(", ")} placeholder="Maths AA SL, English A HL" /></label>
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
