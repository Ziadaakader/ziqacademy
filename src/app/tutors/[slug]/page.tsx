import { ibLabel, bookable } from "@/lib/subjectmatch";
import { fmtNum } from "@/lib/cms";
import Backdrop from "@/components/Backdrop";
import { notFound } from "next/navigation";
import { db, PUBLIC_TUTOR_COLUMNS, Tutor } from "@/lib/supabase";
import { dollars } from "@/lib/format";
import Avatar from "@/components/Avatar";
import BookForm from "./BookForm";

export const dynamic = "force-dynamic";

export default async function TutorPage({ params }: { params: { slug: string } }) {
  const { data } = await db()
    .from("tutors")
    .select(PUBLIC_TUTOR_COLUMNS)
    .eq("slug", params.slug)
    .eq("visible", true)
    .eq("wwcc_status", "verified")
    .maybeSingle();

  if (!data) notFound();
  const t = data as Tutor;

  return (
    <div className="ui">
    <Backdrop />
    <main
      className="wrap page-in"
      style={{ paddingBlock: 48, display: "flex", flexWrap: "wrap", gap: 40, alignItems: "flex-start" }}
    >
      <div style={{ flex: "1 1 420px", minWidth: 0, display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <Avatar name={t.name} photo={t.photo_url} size={88} />
          <div>
            <h1 style={{ fontSize: 40 }}>{t.name}</h1>
            <div className="verified">✔ Verified WWCC</div>
          </div>
        </div>
        {t.headline && <div className="muted">{t.headline}</div>}
        <div className="chips">
          {t.ib_score != null && <span className="chip score">IB score {fmtNum(t.ib_score)}/45</span>}
          {t.atar_equivalent != null && <span className="chip score">Notional ATAR {fmtNum(t.atar_equivalent)}</span>}
          {t.school && <span className="chip score">{t.school}</span>}
        </div>
        <div className="chips">
          {t.subjects.map(ibLabel).map((s) => (
            <span className="chip" key={s}>{s}</span>
          ))}
        </div>
        {t.bio && <p style={{ margin: 0, maxWidth: 640 }}>{t.bio}</p>}
        <p className="muted" style={{ margin: 0, fontSize: 15 }}>
          {t.offers_online ? "Online anywhere in Australia." : ""}
          {t.areas ? ` In person: ${t.areas}.` : ""}
        </p>
      </div>

      <div className="card glassy" style={{ flex: "0 1 380px", width: "100%" }}>
        <h2 style={{ fontSize: 26 }}>Book a lesson</h2>
        <div className="muted" style={{ fontSize: 15 }}>{dollars(t.rate_cents_per_hour)} per hour</div>
        <BookForm subjects={bookable(t.subjects)} tutorId={t.id} rateCentsPerHour={t.rate_cents_per_hour} />
      </div>
    </main>
    </div>
  );
}
