import { db } from "@/lib/supabase";
import { isTutorId, trialPreference, type TrialPreference } from "@/lib/trial";
import { subjectOptions } from "@/lib/subjectmatch";
import type { Metadata } from "next";
import { getContent } from "@/lib/content";
import Backdrop from "@/components/Backdrop";
import FreeForm from "./FreeForm";

export const metadata: Metadata = {
  title: "Book a free session",
  description: "A free 30-minute IB tutoring session. No payment details and no commitment.",
};

export const dynamic = "force-dynamic";

export default async function FreePage({ searchParams }: { searchParams: { tutorId?: string; subject?: string } }) {
  const { tutorId, subject } = searchParams;
  const requested = tutorId !== undefined || subject !== undefined;
  let preference: TrialPreference | null = null;
  if (isTutorId(tutorId) && typeof subject === "string") {
    const { data } = await db().from("tutors").select("id, name, visible, wwcc_status, subjects")
      .eq("id", tutorId).eq("visible", true).eq("wwcc_status", "verified").maybeSingle();
    preference = trialPreference(data, tutorId, subject);
  }
  const c = await getContent("published");
  const subjects = subjectOptions(c.subjects.map(s => s.name));
  return (
    <div className="ui">
    <Backdrop />
    <main className="wrap page-in" style={{ paddingBlock: 56, maxWidth: 720, display: "flex", flexDirection: "column", gap: 16 }}>
      <h1 style={{ fontSize: 44 }}>Book a free session</h1>
      <p style={{ margin: 0, lineHeight: 1.6 }}>
        A free 30-minute IB session. No payment details and no commitment. {process.env.NEXT_PUBLIC_CALCOM_LINK ? "Fill in the form, then pick a time that suits you." : "Our team will contact you with available times."}
      </p>
      {requested && !preference ? (
        <p role="alert">We can’t confirm this tutor and subject. <a href="/tutors">Choose a tutor</a> or <a href="/book/free">send a general enquiry</a>.</p>
      ) : (
        <FreeForm key={preference ? preference.id + preference.subject : "general"} preference={preference}
          subjects={subjects} calLink={process.env.NEXT_PUBLIC_CALCOM_LINK || ""} />
      )}
    </main>
    </div>
  );
}
