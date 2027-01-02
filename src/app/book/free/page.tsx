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

export default async function FreePage() {
  const c = await getContent("published");
  const subjects = subjectOptions(c.subjects.map(s => s.name));
  return (
    <div className="ui">
    <Backdrop />
    <main className="wrap page-in" style={{ paddingBlock: 56, maxWidth: 720, display: "flex", flexDirection: "column", gap: 16 }}>
      <h1 style={{ fontSize: 44 }}>Book a free session</h1>
      <p style={{ margin: 0, lineHeight: 1.6 }}>
        A free 30-minute IB session. No payment details and no commitment. {process.env.NEXT_PUBLIC_CALCOM_LINK ? "Fill in the form, then pick a time that suits you." : "Fill in the form and your tutor will contact you with times for the session."}
      </p>
      <FreeForm subjects={subjects} calLink={process.env.NEXT_PUBLIC_CALCOM_LINK || ""} />
    </main>
    </div>
  );
}
