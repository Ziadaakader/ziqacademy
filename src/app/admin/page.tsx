import { fmtNum } from "@/lib/cms";
import { db } from "@/lib/supabase";
import { isAdmin } from "@/lib/admin";
import { dollars } from "@/lib/format";
import DeleteRequest from "./DeleteRequest";
import PaymentLinkTool from "./PaymentLinkTool";
import ReportActions from "./ReportActions";

export const dynamic = "force-dynamic";

type TutorRow = {
  id: string;
  name: string;
  wwcc_status: string;
  visible: boolean;
  school: string | null;
  ib_score: number | null;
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

export default async function Admin({ searchParams }: { searchParams: { error?: string; mail?: string } }) {
  if (!isAdmin()) {
    return (
      <main className="wrap" style={{ paddingBlock: 64, maxWidth: 420 }}>
        <h1 style={{ fontSize: 32, marginBottom: 20 }}>Admin</h1>
        <form className="form" method="post" action="/api/admin/login">
          <label htmlFor="password">
            Password
            <input id="password" name="password" type="password" required autoComplete="current-password" />
          </label>
          <button className="btn" type="submit">Sign in</button>
          {searchParams.error && <div className="error" role="alert">Wrong password.</div>}
        </form>
      </main>
    );
  }

  const [{ data: tutors, error: tutorsError }, { data: bookings, error: bookingsError }, { data: freeReqs }, { data: reportsData }] = await Promise.all([
    db()
      .from("tutors")
      .select("id, name, wwcc_status, visible, school, ib_score, subjects, bio, rate_cents_per_hour, tutor_private(email, wwcc_number, wwcc_expiry)")
      .order("created_at"),
    db()
      .from("bookings")
      .select("id, student_name, student_email, minutes, amount_cents, status, created_at, tutors(name)")
      .order("created_at", { ascending: false })
      .limit(50),
    db().from("free_requests").select("*").order("created_at", { ascending: false }).limit(100),
    db().from("lesson_reports").select("*").order("created_at", { ascending: false }).limit(15),
  ]);
  const reportRows = (reportsData ?? []) as unknown as { id: string; student_name: string | null; student_email: string; lesson_date: string | null; minutes: number | null; rating: number | null; summary: string; homework: string | null; payment_link: string | null; email_html: string | null; sent_to: string | null; created_at: string; payment_title?: string | null; payment_amount?: string | null; paid_at?: string | null; paid_amount?: string | null; paid_by?: string | null; reminded_at?: string | null; remind_count?: number | null }[];
  const freeRows = (freeReqs ?? []) as unknown as { id: string; name: string; email: string; phone: string; subject: string | null; year_level: string | null; who: string | null; message: string | null; status: string; created_at: string; booked_start?: string | null; no_time?: boolean | null }[];

  const dbError = tutorsError?.message || bookingsError?.message || null;
  const tutorRows = (tutors ?? []) as unknown as TutorRow[];
  const bookingRows = (bookings ?? []) as unknown as BookingRow[];

  return (
    <main className="wrap" style={{ paddingBlock: 48, display: "flex", flexDirection: "column", gap: 40 }}>
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h1 style={{ fontSize: 32 }}>Admin</h1>
        <div>
          <a className="btn" href="/admin/builder">Open the builder</a>
        </div>
      </section>
      <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <h2 style={{ fontSize: 28 }}>Lesson report</h2>
        <p className="muted" style={{ margin: 0 }}>Send after a lesson: how it went, what you covered and the homework. Add a Stripe payment link and the same email carries the Pay button, so a payment never goes out without the lesson notes.</p>
        <PaymentLinkTool />
        {reportRows.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <b>Recent reports</b>
            {reportRows.map((r) => (
              <details key={r.id} style={{ border: "1px solid var(--line)", borderRadius: 12, padding: "10px 14px" }}>
                <summary style={{ cursor: "pointer", display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", fontSize: 14 }}>
                  <span style={{ minWidth: 110 }}>{r.lesson_date ? new Date(r.lesson_date + "T12:00:00").toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }) : new Date(r.created_at).toLocaleDateString("en-AU")}</span>
                  <span style={{ flex: "1 1 160px" }}><b>{r.student_name || r.student_email}</b> · {r.rating}/5</span>
                  {r.payment_link && (r.paid_at
                    ? <span style={{ color: "#15803d", fontWeight: 700 }}>Paid{r.paid_amount ? ` ${r.paid_amount}` : ""} · {new Date(r.paid_at).toLocaleDateString("en-AU", { timeZone: "Australia/Melbourne", day: "numeric", month: "short" })}</span>
                    : <><span style={{ color: "#b45309", fontWeight: 700 }}>Not paid{r.payment_amount ? ` (${r.payment_amount})` : ""}</span><ReportActions id={r.id} name={r.student_name || ""} canRemind compact /></>)}
                  <span className="muted">View</span>
                </summary>
                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12, fontSize: 14, lineHeight: 1.6 }}>
                  <div className="muted">Sent to {r.sent_to || r.student_email} on {new Date(r.created_at).toLocaleString("en-AU", { timeZone: "Australia/Melbourne", dateStyle: "medium", timeStyle: "short" })}{r.minutes ? ` · ${r.minutes} min lesson` : ""}</div>
                  <div><b>Summary</b><div style={{ whiteSpace: "pre-wrap" }}>{r.summary}</div></div>
                  {r.homework && <div><b>Homework</b><div style={{ whiteSpace: "pre-wrap" }}>{r.homework}</div></div>}
                  {r.payment_link && (
                    <div>
                      <b>Payment</b>
                      <div>{r.paid_at
                        ? <span style={{ color: "#15803d" }}>Paid{r.paid_amount ? ` ${r.paid_amount}` : ""} on {new Date(r.paid_at).toLocaleString("en-AU", { timeZone: "Australia/Melbourne", dateStyle: "medium", timeStyle: "short" })}{r.paid_by ? ` (${r.paid_by})` : ""}</span>
                        : <span style={{ color: "#b45309" }}>Not paid yet{r.payment_title ? ` · ${r.payment_title}` : ""}{r.payment_amount ? ` · ${r.payment_amount}` : ""}</span>}</div>
                      {!r.paid_at && r.reminded_at && <div className="muted">Reminder sent {new Date(r.reminded_at).toLocaleDateString("en-AU", { timeZone: "Australia/Melbourne", day: "numeric", month: "short" })}{(r.remind_count ?? 0) > 1 ? ` (${r.remind_count} times)` : ""}</div>}
                      <div style={{ wordBreak: "break-all" }} className="muted">{r.payment_link}</div>
                      {!r.paid_at && <div style={{ marginTop: 8 }}><ReportActions id={r.id} name={r.student_name || ""} canRemind /></div>}
                    </div>
                  )}
                  {r.email_html && (
                    <details>
                      <summary style={{ cursor: "pointer" }}>See the email exactly as the student got it</summary>
                      <iframe title="Report email" srcDoc={r.email_html} sandbox="" style={{ width: "100%", height: 760, border: "1px solid var(--line)", borderRadius: 12, background: "#fff", marginTop: 8 }} />
                    </details>
                  )}
                  <form action="/api/admin/reports" method="post">
                    <input type="hidden" name="id" value={r.id} />
                    <button className="btn small" type="submit" style={{ color: "#d33" }}>Delete</button>
                  </form>
                </div>
              </details>
            ))}
          </div>
        )}
      </section>
      <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <h2 style={{ fontSize: 28 }}>Tutors and WWCC checks</h2>
        {dbError && (
          <p className="error" role="alert">Database error: {dbError}</p>
        )}
        {!dbError && tutorRows.length === 0 && (
          <p className="error" role="alert">
            The database returned no tutors. This usually means SUPABASE_SERVICE_ROLE_KEY is the wrong key (it must be
            the secret or service_role key), SUPABASE_URL points at a different project, or seed.sql was not run.
          </p>
        )}
        <p className="muted" style={{ margin: 0, maxWidth: 680 }}>
          Check each card on the{" "}
          <a
            href="https://www.service.vic.gov.au/services/working-with-children-check-status-checker/transaction#check"
            target="_blank"
            rel="noopener noreferrer"
          >
            Service Victoria status checker
          </a>{" "}
          first. Then set the hourly rate in dollars, enter the expiry date and verify. A tutor only appears on the public site once verified.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr><th>Tutor</th><th>WWCC number</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              {tutorRows.map((t) => (
                <tr key={t.id}>
                  <td style={{ maxWidth: 320 }}>
                    <strong>{t.name}</strong>
                    <div className="muted" style={{ fontSize: 13 }}>{t.tutor_private?.email}</div>
                    <div style={{ fontSize: 13 }}>
                      {[t.school, t.ib_score != null ? `IB score ${fmtNum(t.ib_score)}/45` : null].filter(Boolean).join(" · ")}
                    </div>
                    <div style={{ fontSize: 13 }}>{t.subjects.join(", ")}</div>
                    {t.bio && <div className="muted" style={{ fontSize: 13 }}>{t.bio}</div>}
                  </td>
                  <td>
                    {t.tutor_private?.wwcc_number ?? "none"}
                    {t.tutor_private?.wwcc_expiry && (
                      <div className="muted" style={{ fontSize: 13 }}>expires {t.tutor_private.wwcc_expiry}</div>
                    )}
                  </td>
                  <td>{t.wwcc_status}{t.visible ? " · listed" : ""}</td>
                  <td>
                    <form method="post" action="/api/admin/wwcc" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                      <input type="hidden" name="tutorId" value={t.id} />
                      <input
                        type="number"
                        name="rate"
                        min={10}
                        max={500}
                        step="0.5"
                        aria-label={`Hourly rate in dollars for ${t.name}`}
                        defaultValue={t.rate_cents_per_hour / 100}
                        style={{ width: 90 }}
                      />
                      <input
                        type="date"
                        name="expiry"
                        aria-label={`WWCC expiry for ${t.name}`}
                        defaultValue={t.tutor_private?.wwcc_expiry ?? ""}
                      />
                      <button className="btn small" name="action" value="verify" type="submit">Verify</button>
                      <button className="btn small danger" name="action" value="reject" type="submit" formNoValidate>
                        Reject
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <h2 style={{ fontSize: 28 }}>Free session requests</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr><th>When</th><th>Who</th><th>Contact</th><th>Details</th><th>Status</th></tr>
            </thead>
            <tbody>
              {freeRows.map((r) => (
                <tr key={r.id}>
                  <td>{new Date(r.created_at).toLocaleString("en-AU", { timeZone: "Australia/Melbourne" })}</td>
                  <td>{r.name}<div className="muted" style={{ fontSize: 13 }}>{r.who}</div></td>
                  <td>{r.phone}<div className="muted" style={{ fontSize: 13 }}>{r.email}</div></td>
                  <td>{[r.subject, r.year_level].filter(Boolean).join(", ")}<div className="muted" style={{ fontSize: 13 }}>{r.message}</div>
                    {r.no_time && !r.booked_start && <div style={{ fontSize: 13, marginTop: 4, color: "#b45309" }}><b>No time suited them. Contact them.</b></div>}
                    {r.booked_start && <div style={{ fontSize: 13, marginTop: 4 }}><b>Booked:</b> {new Date(r.booked_start).toLocaleString("en-AU", { timeZone: "Australia/Melbourne", dateStyle: "medium", timeStyle: "short" })}</div>}
                  </td>
                  <td>
                    <form action="/api/admin/free" method="post">
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value={r.status === "new" ? "contacted" : "new"} />
                      <button className="btn small" type="submit">{r.status === "new" ? "New: mark contacted" : "Contacted: undo"}</button>
                    </form>
                    <DeleteRequest id={r.id} name={r.name} />
                  </td>
                </tr>
              ))}
              {freeRows.length === 0 && <tr><td colSpan={5} className="muted">No requests yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <h2 style={{ fontSize: 28 }}>Recent bookings</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr><th>When</th><th>Student</th><th>Tutor</th><th>Length</th><th>Amount</th><th>Status</th></tr>
            </thead>
            <tbody>
              {bookingRows.map((b) => (
                <tr key={b.id}>
                  <td>{new Date(b.created_at).toLocaleString("en-AU", { timeZone: "Australia/Melbourne" })}</td>
                  <td>{b.student_name}<div className="muted" style={{ fontSize: 13 }}>{b.student_email}</div></td>
                  <td>{b.tutors?.name}</td>
                  <td>{b.minutes} min</td>
                  <td>{dollars(b.amount_cents)}</td>
                  <td>{b.status}</td>
                </tr>
              ))}
              {bookingRows.length === 0 && (
                <tr><td colSpan={6} className="muted">No bookings yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
