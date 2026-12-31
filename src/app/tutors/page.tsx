import { fmtNum } from "@/lib/cms";
import Link from "next/link";
import Backdrop from "@/components/Backdrop";
import { db, PUBLIC_TUTOR_COLUMNS, Tutor } from "@/lib/supabase";
import { dollars, priceFor } from "@/lib/format";
import Avatar from "@/components/Avatar";

export const dynamic = "force-dynamic";

export default async function Tutors() {
  const { data, error } = await db()
    .from("tutors")
    .select(PUBLIC_TUTOR_COLUMNS)
    .eq("visible", true)
    .eq("wwcc_status", "verified")
    .order("created_at", { ascending: true });

  const tutors = (data ?? []) as Tutor[];

  return (
    <div className="ui">
    <Backdrop />
    <main className="wrap page-in" style={{ paddingBlock: 48, display: "flex", flexDirection: "column", gap: 32 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 680 }}>
        <h1 style={{ fontSize: 44 }}>IB tutors for Year 11 and 12</h1>
        <p className="muted" style={{ margin: 0 }}>
          One-on-one lessons online across Australia. Every tutor shown here has a Working with Children Check that we
          have verified.
        </p>
      </div>

      {error && <p className="error">Could not load tutors. Try again shortly.</p>}
      {!error && tutors.length === 0 && <p className="muted">No tutors are listed yet.</p>}

      <div className="grid">
        {tutors.map((t) => (
          <div className="card" key={t.id}>
            <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
              <Avatar name={t.name} photo={t.photo_url} />
              <div style={{ minWidth: 0 }}>
                <h2 style={{ fontSize: 22 }}>{t.name}</h2>
                <div className="verified">✔ Verified WWCC</div>
              </div>
            </div>
            {t.headline && <div className="muted" style={{ fontSize: 15 }}>{t.headline}</div>}
            <div className="chips">
              {t.ib_score != null && <span className="chip score">IB score {fmtNum(t.ib_score)}/45</span>}
              {t.atar_equivalent != null && <span className="chip score">Notional ATAR {fmtNum(t.atar_equivalent)}</span>}
            </div>
            <div className="chips">
              {t.subjects.map((s) => (
                <span className="chip" key={s}>{s}</span>
              ))}
            </div>
            <div className="row" style={{ borderTop: "1px solid var(--line)", paddingTop: 14, marginTop: "auto" }}>
              <div>
                From <strong>{dollars(priceFor(t.rate_cents_per_hour, 30))}</strong>{" "}
                <span className="muted">/ 30 min</span>
              </div>
              <Link href={`/tutors/${t.slug}`} className="btn small">Profile</Link>
            </div>
          </div>
        ))}
      </div>
    </main>
    </div>
  );
}
