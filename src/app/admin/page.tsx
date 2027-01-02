import Avatar from "@/components/Avatar";
import { fmtNum } from "@/lib/cms";
import { db } from "@/lib/supabase";
import { isAdmin } from "@/lib/admin";
import { dollars } from "@/lib/format";
import DeleteRequest from "./DeleteRequest";
import DeleteBooking from "./DeleteBooking";
import DeleteTutorButton from "./DeleteTutorButton";
import { condense } from "@/lib/levels";
import { stripeReceived, toCents } from "@/lib/earnings";
import PaymentLinkTool from "./PaymentLinkTool";
import ReportActions from "./ReportActions";
import EmailPreview from "./EmailPreview";
import AdminShell, { type Tab } from "./AdminShell";
import Backdrop from "@/components/Backdrop";

export const dynamic = "force-dynamic";

type TutorRow = {
  id: string;
  name: string;
  wwcc_status: string;
  visible: boolean;
  photo_url?: string | null;
  school: string | null;
  ib_score: number | null;
  atar_equivalent?: number | null;
  subjects: string[];
  bio: string | null;
  rate_cents_per_hour: number;
  tutor_private: { email: string | null; wwcc_number: string | null; wwcc_expiry: string | null } | null;
};

type BookingRow = {
  id: string;
  student_name: string;
  student_email: string;
  minutes: number;
  amount_cents: number;
  status: string;
  created_at: string;
  tutors: { name: string } | null;
};

const FLASH: Record<string, { ok: boolean; text: string }> = {
  verified: { ok: true, text: "Verified. The tutor is listed on the site and a welcome email was sent." },
  "verified-nomail": { ok: true, text: "Verified and listed. No welcome email was sent because FROM_EMAIL is not set in Vercel yet." },
  "verified-noaddress": { ok: true, text: "Verified and listed. There is no email address on this tutor, so no welcome email was sent. Add one below." },
  mailfail: { ok: false, text: "Verified and listed, but the welcome email could not be sent. Check the Resend settings." },
  deleted: { ok: true, text: "Tutor deleted." },
  hasbookings: { ok: true, text: "This tutor has bookings, and those are payment records, so they were not deleted. They are hidden from the site instead." },
  "scores-approved": { ok: true, text: "Scores approved. They now show on the tutor's profile." },
  "scores-declined": { ok: true, text: "Score change declined. The profile keeps the old numbers." },
  "scores-gone": { ok: false, text: "That request was already handled." },
  "scores-error": { ok: false, text: "Could not update the profile. Try again." },
  emailsaved: { ok: true, text: "Sign-in email saved." },
  bademail: { ok: false, text: "Enter a valid email address." },
  emailtaken: { ok: false, text: "Another tutor already uses that email." },
  emailfail: { ok: false, text: "Could not save the email. Try again." },
};

export default async function Admin({ searchParams }: { searchParams: { error?: string; mail?: string; msg?: string } }) {
  if (!isAdmin()) {
    return (
      <div className="ui">
        <Backdrop />
        <main className="wrap page-in" style={{ paddingBlock: 80, maxWidth: 460 }}>
          <form className="form card glassy" method="post" action="/api/admin/login">
            <h1 style={{ fontSize: 32 }}>Admin</h1>
            <p className="muted" style={{ margin: 0 }}>Sign in to manage tutors, requests and lesson reports.</p>
            <label htmlFor="password">
              Password
              <input id="password" name="password" type="password" required autoComplete="current-password" />
            </label>
            <button className="btn" type="submit">Sign in</button>
            {searchParams.error && <div className="error" role="alert">That password is not right. Try again.</div>}
          </form>
        </main>
      </div>
    );
  }

  const [{ data: tutors, error: tutorsError }, { data: bookings, error: bookingsError }, { data: freeReqs }, { data: reportsData }, stripeTotal] = await Promise.all([
    db()
      .from("tutors")
      .select("id, name, photo_url, wwcc_status, visible, school, ib_score, atar_equivalent, subjects, bio, rate_cents_per_hour, tutor_private(email, wwcc_number, wwcc_expiry)")
      .order("created_at"),
    db()
      .from("bookings")
      .select("id, student_name, student_email, minutes, amount_cents, status, created_at, tutors(name)")
      .order("created_at", { ascending: false })
      .limit(50),
    db().from("free_requests").select("*").order("created_at", { ascending: false }).limit(100),
    db().from("lesson_reports").select("*").order("created_at", { ascending: false }).limit(40),
    stripeReceived(),
  ]);
  const reportRows = (reportsData ?? []) as unknown as { id: string; student_name: string | null; student_email: string; lesson_date: string | null; minutes: number | null; rating: number | null; summary: string; homework: string | null; payment_link: string | null; email_html: string | null; sent_to: string | null; created_at: string; payment_title?: string | null; payment_amount?: string | null; paid_at?: string | null; paid_amount?: string | null; paid_by?: string | null; reminded_at?: string | null; remind_count?: number | null }[];
  const allFree = (freeReqs ?? []) as unknown as { id: string; name: string; email: string; phone: string; subject: string | null; year_level: string | null; who: string | null; message: string | null; status: string; created_at: string; booked_start?: string | null; no_time?: boolean | null; unfinished_reminded_at?: string | null }[];
  // With Cal.com on, a request only counts once they pick a time (or say none suit them). Step 1 alone is kept out of
  // the list because it sends you no email.
  const calOn = !!process.env.NEXT_PUBLIC_CALCOM_LINK;
  const isDone = (r: (typeof allFree)[number]) => !calOn || !!r.booked_start || !!r.no_time;
  const freeRows = allFree.filter(isDone);
  const unfinishedRows = allFree.filter((r) => !isDone(r));
  const unfinished = unfinishedRows.length;

  // Score changes waiting for you. Needs supabase/tutor_scores.sql; without it this list is just empty.
  let scoreReqs: { id: string; tutor_id: string; ib_score: number | null; atar: number | null; created_at: string }[] = [];
  try {
    const { data: rq } = await db().from("tutor_score_requests").select("id, tutor_id, ib_score, atar, created_at").eq("status", "pending").order("created_at");
    scoreReqs = (rq ?? []) as typeof scoreReqs;
  } catch {}

  const dbError = tutorsError?.message || bookingsError?.message || null;
  const tutorRows = (tutors ?? []) as unknown as TutorRow[];
  const bookingRows = (bookings ?? []) as unknown as BookingRow[];


  const when = (iso: string) => new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Melbourne", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-AU", { timeZone: "Australia/Melbourne", day: "numeric", month: "short" });
  const hourMel = Number(new Date().toLocaleString("en-AU", { timeZone: "Australia/Melbourne", hour: "numeric", hour12: false }));
  const hello = hourMel < 12 ? "Good morning" : hourMel < 18 ? "Good afternoon" : "Good evening";

  const newReqs = freeRows.filter((r) => r.status === "new");
  const unpaid = reportRows.filter((r) => r.payment_link && !r.paid_at);
  const toVerify = tutorRows.filter((t) => t.wwcc_status === "pending");
  const tutorTodo = toVerify.length + scoreReqs.length;
  const flash = searchParams.msg ? FLASH[searchParams.msg] : undefined;
  const paidBookings = bookingRows.filter((b) => b.status === "paid");
  const paidTotal = paidBookings.reduce((s, b) => s + b.amount_cents, 0);
  // Money made: everything Stripe received (this already includes tutor-page bookings and payment links),
  // plus reports you marked as paid by hand (cash or bank transfer), which Stripe never sees.
  const byHand = reportRows.filter((r) => r.paid_at && r.paid_by === "marked by hand").reduce((sum, r) => sum + toCents(r.paid_amount || r.payment_amount), 0);
  const moneyTotal = (stripeTotal.ok ? stripeTotal.cents : paidTotal) + byHand;
  const initial = (n: string) => (n.trim()[0] || "?").toUpperCase();

  const overview = (
    <>
      <div className="cp-head">
        <h2>{hello}, Ziad</h2>
        <p>Here is what needs you today.</p>
      </div>
      <div className="stats">
        <button type="button" data-go="free" className={"stat glass" + (newReqs.length ? " hot" : "")}><b>{newReqs.length}</b><span>New free session requests</span></button>
        <button type="button" data-go="reports" className={"stat glass" + (unpaid.length ? " hot" : "")}><b>{unpaid.length}</b><span>Reports waiting for payment</span></button>
        <button type="button" data-go="tutors" className={"stat glass" + (tutorTodo ? " hot" : "")}><b>{tutorTodo}</b><span>Tutor things to review{scoreReqs.length ? ` (${toVerify.length} WWCC, ${scoreReqs.length} score change${scoreReqs.length === 1 ? "" : "s"})` : " (WWCC checks)"}</span></button>
        <button type="button" data-go="bookings" className="stat glass good"><b>{dollars(moneyTotal)}</b><span>Money made{stripeTotal.ok ? ` (Stripe ${dollars(stripeTotal.cents)}${byHand ? ` + by hand ${dollars(byHand)}` : ""})` : ` (site bookings${byHand ? " + by hand" : ""}). ${stripeTotal.reason}`}</span></button>
      </div>
      <div className="two">
        <div className="glass" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 12 }}>
          <h3 className="sect-title">New requests</h3>
          {newReqs.length === 0 && <div className="muted">All caught up.</div>}
          {newReqs.slice(0, 5).map((r) => (
            <div key={r.id} style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <div className="avatar" style={{ width: 40, height: 40, fontSize: 17 }}>{initial(r.name)}</div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <b>{r.name}</b>
                <div className="muted" style={{ fontSize: 13 }}>{[r.subject, r.year_level].filter(Boolean).join(" · ") || "No subject given"} · {when(r.created_at)}</div>
              </div>
              {r.booked_start ? <span className="badge ok">Booked</span> : r.no_time ? <span className="badge warn">Needs a time</span> : <span className="badge new">New</span>}
            </div>
          ))}
          {newReqs.length > 0 && <button type="button" className="btn quiet small" data-go="free" style={{ alignSelf: "flex-start" }}>See all requests</button>}
        </div>
        <div className="glass" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 12 }}>
          <h3 className="sect-title">Waiting for payment</h3>
          {unpaid.length === 0 && <div className="muted">Everyone has paid.</div>}
          {unpaid.slice(0, 5).map((r) => (
            <div key={r.id} style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ minWidth: 0, flex: "1 1 140px" }}>
                <b>{r.student_name || r.student_email}</b>
                <div className="muted" style={{ fontSize: 13 }}>{r.payment_amount || "Amount not saved"} · sent {day(r.created_at)}{r.reminded_at ? ` · reminded ${day(r.reminded_at)}` : ""}</div>
              </div>
              <ReportActions id={r.id} name={r.student_name || ""} canRemind compact />
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <button type="button" className="btn" data-go="reports">Write a lesson report</button>
        <a className="btn quiet" href="/admin/builder">Edit the website</a>
      </div>
    </>
  );

  const free = (
    <>
      <div className="cp-head">
        <h2>Free session requests</h2>
        <p>Everyone who booked a time in the calendar, or said none of the times suit them.</p>
      </div>
      <div className="list">
        {freeRows.map((r) => (
          <div key={r.id} className="rowcard glass">
            <div className="who">
              <div className="avatar">{initial(r.name)}</div>
              <div>
                <b style={{ fontSize: 17 }}>{r.name}</b>
                <div className="muted" style={{ fontSize: 13 }}>{r.who || "Student"} · {when(r.created_at)}</div>
                <div style={{ marginTop: 6 }}>
                  {r.booked_start ? <span className="badge ok">Booked {when(r.booked_start)}</span>
                    : r.no_time ? <span className="badge warn">No time suited. Contact them</span>
                    : r.status === "new" ? <span className="badge new">New</span> : <span className="badge mute">Contacted</span>}
                </div>
              </div>
            </div>
            <div className="body">
              <div className="chips">
                {r.subject && <span className="chip">{r.subject}</span>}
                {r.year_level && <span className="chip">{r.year_level}</span>}
              </div>
              <div><a href={`mailto:${r.email}`}>{r.email}</a> · <a href={`tel:${r.phone}`}>{r.phone}</a></div>
              {r.message && <div className="muted" style={{ whiteSpace: "pre-wrap" }}>{r.message}</div>}
            </div>
            <div className="acts">
              <form action="/api/admin/free" method="post">
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="status" value={r.status === "new" ? "contacted" : "new"} />
                <button className="btn small quiet" type="submit" style={{ width: "100%" }}>{r.status === "new" ? "Mark contacted" : "Mark as new"}</button>
              </form>
              <DeleteRequest id={r.id} name={r.name} />
            </div>
          </div>
        ))}
        {freeRows.length === 0 && <div className="glass empty">No requests yet. They appear here once someone books a time on the calendar or says none of the times suit them.</div>}
        {unfinished > 0 && (
          <details className="glass" style={{ padding: "12px 18px" }}>
            <summary style={{ cursor: "pointer", fontSize: 14 }}>{unfinished} {unfinished === 1 ? "person" : "people"} did step 1 but never picked a time <span className="muted">(you are emailed when this happens)</span></summary>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
              {unfinishedRows.map((r) => (
                <div key={r.id} style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", fontSize: 14 }}>
                  <span style={{ flex: "1 1 220px", minWidth: 0 }}><b>{r.name}</b> <span className="muted">· {r.email} · {r.phone} · {when(r.created_at)}</span></span>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    {r.unfinished_reminded_at && <span className="badge ok">Reminded {day(r.unfinished_reminded_at)}</span>}
                    <form action="/api/admin/free" method="post"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="action" value="remind" /><button className="btn small" type="submit">{r.unfinished_reminded_at ? "Remind again" : "Send reminder"}</button></form>
                    <DeleteRequest id={r.id} name={r.name} />
                  </div>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    </>
  );

  const reports = (
    <>
      <div className="cp-head">
        <h2>Lesson reports</h2>
        <p>Send after a lesson: how it went, what you covered and the homework. Add a Stripe payment link and the same email carries the Pay button, so a payment never goes out without the lesson notes.</p>
      </div>
      <div className="two">
        <PaymentLinkTool />
        <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
          <h3 className="sect-title">Sent reports</h3>
          {reportRows.length === 0 && <div className="glass empty">Reports you send will be listed here.</div>}
          {reportRows.map((r) => (
            <div key={r.id} className="glass rep">
            <details style={{ padding: "14px 18px" }}>
              <summary className={"rep-sum" + (r.payment_link && !r.paid_at ? " has-act" : "")} style={{ cursor: "pointer", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", fontSize: 14 }}>
                <span style={{ flex: "1 1 150px", minWidth: 0 }}>
                  <b style={{ fontSize: 16 }}>{r.student_name || r.student_email}</b>
                  <div className="muted" style={{ fontSize: 13 }}>{r.lesson_date ? new Date(r.lesson_date + "T12:00:00").toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }) : day(r.created_at)}{r.rating ? ` · ${r.rating}/5` : ""}</div>
                </span>
                {r.payment_link && (r.paid_at
                  ? <span className="badge ok">Paid{r.paid_amount ? ` ${r.paid_amount}` : ""} · {day(r.paid_at)}</span>
                  : <span className="badge warn">Not paid{r.payment_amount ? ` ${r.payment_amount}` : ""}</span>)}
              </summary>
              <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 14, fontSize: 14, lineHeight: 1.6 }}>
                <div className="muted">Sent to {r.sent_to || r.student_email} on {when(r.created_at)}{r.minutes ? ` · ${r.minutes} min lesson` : ""}</div>
                <div><b>Summary</b><div style={{ whiteSpace: "pre-wrap" }}>{r.summary}</div></div>
                {r.homework && <div><b>Homework</b><div style={{ whiteSpace: "pre-wrap" }}>{r.homework}</div></div>}
                {r.payment_link && (
                  <div>
                    <b>Payment</b>
                    <div>{r.paid_at
                      ? <span style={{ color: "var(--green)" }}>Paid{r.paid_amount ? ` ${r.paid_amount}` : ""} on {when(r.paid_at)}{r.paid_by ? ` (${r.paid_by})` : ""}</span>
                      : <span style={{ color: "#ffb454" }}>Not paid yet{r.payment_title ? ` · ${r.payment_title}` : ""}{r.payment_amount ? ` · ${r.payment_amount}` : ""}</span>}</div>
                    {!r.paid_at && r.reminded_at && <div className="muted">Reminder sent {day(r.reminded_at)}{(r.remind_count ?? 0) > 1 ? ` (${r.remind_count} times)` : ""}</div>}
                    <div style={{ wordBreak: "break-all" }} className="muted">{r.payment_link}</div>
                    {!r.paid_at && <div style={{ marginTop: 8 }}><ReportActions id={r.id} name={r.student_name || ""} canRemind /></div>}
                  </div>
                )}
                {r.email_html && <EmailPreview html={r.email_html} />}
                <form action="/api/admin/reports" method="post">
                  <input type="hidden" name="id" value={r.id} />
                  <button className="btn small danger" type="submit">Delete</button>
                </form>
              </div>
            </details>
            {r.payment_link && !r.paid_at && <div className="rep-act"><ReportActions id={r.id} name={r.student_name || ""} canRemind compact /></div>}
            </div>
          ))}
        </div>
      </div>
    </>
  );

  const tutorsTab = (
    <>
      <div className="cp-head">
        <h2>Tutors and WWCC checks</h2>
        <p>
          Check each tutor on the{" "}
          <a href="https://www.service.vic.gov.au/services/working-with-children-check-status-checker/transaction#check" target="_blank" rel="noopener noreferrer">Service Victoria status checker</a>{" "}
          first. Then set the hourly rate, enter the expiry date and verify. A tutor only appears on the public site once verified.
        </p>
      </div>
      {flash && <div className={"pt-flash " + (flash.ok ? "ok" : "bad")} role="status">{flash.text}</div>}
      {scoreReqs.length > 0 && (
        <div className="glass" style={{ padding: 16, display: "grid", gap: 10 }}>
          <h3 className="sect-title">Score changes to approve</h3>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>Tutors asked to change these. Their public profile keeps the old numbers until you approve.</p>
          {scoreReqs.map((r) => {
            const t = tutorRows.find((x) => x.id === r.tutor_id);
            const show = (n: number | null | undefined) => (n == null ? "not set" : fmtNum(n));
            return (
              <div key={r.id} style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", padding: "10px 0", borderTop: "1px solid var(--line)" }}>
                <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                  <b>{t?.name ?? "A tutor"}</b>
                  <div style={{ fontSize: 14 }}>IB {show(t?.ib_score)} → <b>{show(r.ib_score)}</b> · ATAR {show(t?.atar_equivalent)} → <b>{show(r.atar)}</b></div>
                  <div className="muted" style={{ fontSize: 12 }}>Asked {when(r.created_at)}</div>
                </div>
                <form method="post" action="/api/admin/tutor-scores" style={{ display: "flex", gap: 8 }}>
                  <input type="hidden" name="id" value={r.id} />
                  <button className="btn small" name="action" value="approve" type="submit">Approve</button>
                  <button className="btn small quiet" name="action" value="decline" type="submit">Decline</button>
                </form>
              </div>
            );
          })}
        </div>
      )}
      {dbError && <p className="error" role="alert">Database error: {dbError}</p>}
      {!dbError && tutorRows.length === 0 && (
        <p className="error" role="alert">The database returned no tutors. This usually means the Supabase key is wrong (it must be the secret key), SUPABASE_URL points at a different project, or seed.sql was not run.</p>
      )}
      <div className="list">
        {tutorRows.map((t) => (
          <div key={t.id} className="rowcard tcard glass">
            <div className="who">
              <Avatar name={t.name} photo={t.photo_url} />
              <div>
                <b style={{ fontSize: 17 }}>{t.name}</b>
                <div className="muted" style={{ fontSize: 13, overflowWrap: "anywhere" }}>{t.tutor_private?.email}</div>
                <div style={{ marginTop: 6, display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {t.wwcc_status === "verified" ? <span className="badge ok">Verified</span> : t.wwcc_status === "rejected" ? <span className="badge bad">Not verified</span> : <span className="badge new">Waiting for check</span>}
                  {t.visible && <span className="badge mute">Listed</span>}
                </div>
              </div>
            </div>
            <div className="body">
              <div>{[t.school, t.ib_score != null ? `IB score ${fmtNum(t.ib_score)}/45` : null, t.atar_equivalent != null ? `Notional ATAR ${fmtNum(t.atar_equivalent)}` : null].filter(Boolean).join(" · ")}</div>
              <div className="chips">{condense(t.subjects).map((s) => <span className="chip" key={s}>{s}</span>)}</div>
              {t.bio && <div className="muted">{t.bio}</div>}
              <form method="post" action="/api/admin/tutor-photo" encType="multipart/form-data" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <input type="hidden" name="tutorId" value={t.id} />
                <label htmlFor={`ph-${t.id}`} className="muted" style={{ fontSize: 13 }}>Profile picture</label>
                <input id={`ph-${t.id}`} type="file" name="file" accept="image/jpeg,image/png,image/webp" required style={{ maxWidth: 200, fontSize: 12 }} />
                <button className="btn small" type="submit">{t.photo_url ? "Replace" : "Upload"}</button>
                {t.photo_url && <button className="btn small quiet" type="submit" name="remove" value="1" formNoValidate>Remove</button>}
              </form>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <form method="post" action="/api/admin/tutor-email" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", flex: "1 1 260px" }}>
                  <input type="hidden" name="tutorId" value={t.id} />
                  <label htmlFor={`em-${t.id}`} className="muted" style={{ fontSize: 13 }}>Sign-in email</label>
                  <input id={`em-${t.id}`} type="email" name="email" required defaultValue={t.tutor_private?.email ?? ""} placeholder="name@example.com" style={{ flex: "1 1 180px", minWidth: 0 }} />
                  <button className="btn small quiet" type="submit">Save</button>
                </form>
                <form method="post" action="/api/admin/tutor-portal" target="_blank">
                  <input type="hidden" name="tutorId" value={t.id} />
                  <button className="btn small ghost" type="submit">Open their portal</button>
                </form>
              </div>
              <div className="muted" style={{ fontSize: 13 }}>WWCC {t.tutor_private?.wwcc_number ?? "none"}{t.tutor_private?.wwcc_expiry ? ` · expires ${t.tutor_private.wwcc_expiry}` : ""}</div>
            </div>
            <form method="post" action="/api/admin/wwcc" className="acts tacts">
              <input type="hidden" name="tutorId" value={t.id} />
              <label htmlFor={`rate-${t.id}`}>Hourly rate ($)
                <input id={`rate-${t.id}`} type="number" name="rate" min={10} max={500} step="0.5" defaultValue={t.rate_cents_per_hour / 100} />
              </label>
              <label htmlFor={`exp-${t.id}`}>WWCC expiry
                <input id={`exp-${t.id}`} type="date" name="expiry" defaultValue={t.tutor_private?.wwcc_expiry ?? ""} />
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn small" name="action" value="verify" type="submit" style={{ flex: 1 }}>Verify</button>
                <DeleteTutorButton name={t.name} />
              </div>
            </form>
          </div>
        ))}
      </div>
    </>
  );

  const bookingsTab = (
    <>
      <div className="cp-head">
        <h2>Bookings</h2>
        <p>Sessions paid for through the tutor pages.</p>
      </div>
      <div className="glass scroll" style={{ padding: 8 }}>
        <table>
          <thead><tr><th>When</th><th>Student</th><th>Tutor</th><th>Length</th><th>Amount</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {bookingRows.map((b) => (
              <tr key={b.id}>
                <td>{when(b.created_at)}</td>
                <td>{b.student_name}<div className="muted" style={{ fontSize: 13 }}>{b.student_email}</div></td>
                <td>{b.tutors?.name}</td>
                <td>{b.minutes} min</td>
                <td>{dollars(b.amount_cents)}</td>
                <td><span className={"badge " + (b.status === "paid" ? "ok" : "mute")}>{b.status}</span></td>
                <td><DeleteBooking id={b.id} name={b.student_name || b.student_email} /></td>
              </tr>
            ))}
            {bookingRows.length === 0 && <tr><td colSpan={6} className="muted">No bookings yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );

  const tabs: Tab[] = [
    { id: "overview", label: "Overview", icon: "home", node: overview },
    { id: "free", label: "Free requests", icon: "inbox", count: newReqs.length, sub: unfinished > 0 ? `${unfinished} left after step 1` : undefined, node: free },
    { id: "reports", label: "Lesson reports", icon: "doc", count: unpaid.length, node: reports },
    { id: "tutors", label: "Tutors", icon: "people", count: tutorTodo, node: tutorsTab },
    { id: "bookings", label: "Bookings", icon: "card", node: bookingsTab },
  ];

  return (
    <div className="ui">
      <Backdrop />
      <AdminShell tabs={tabs} builderHref="/admin/builder" />
    </div>
  );
}
