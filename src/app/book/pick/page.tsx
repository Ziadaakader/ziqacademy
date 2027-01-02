import type { Metadata } from "next";
import Link from "next/link";
import Backdrop from "@/components/Backdrop";
import { getRow, sigOk } from "@/lib/unfinished";
import PickTime from "./PickTime";

export const metadata: Metadata = { title: "Pick a time", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function PickPage({ searchParams }: { searchParams: { id?: string; sig?: string } }) {
  const id = searchParams.id || "", sig = searchParams.sig || "";
  const row = id && sigOk(id, sig) ? await getRow(id) : null;
  const calLink = process.env.NEXT_PUBLIC_CALCOM_LINK || "";
  return (
    <div className="ui">
      <Backdrop />
      <main className="wrap page-in" style={{ paddingBlock: 56, maxWidth: 640, display: "flex", flexDirection: "column", gap: 16 }}>
        {!row || !calLink ? (
          <>
            <h1 style={{ fontSize: 40 }}>This link doesn’t work</h1>
            <p style={{ margin: 0, lineHeight: 1.6 }}>It may be incomplete. You can ask for a free session again and pick a time.</p>
            <div><Link href="/book/free" className="btn">Book a free session</Link></div>
          </>
        ) : row.booked_start ? (
          <>
            <h1 style={{ fontSize: 40 }}>You’re already booked</h1>
            <p style={{ margin: 0, lineHeight: 1.6 }}>Your time is in the calendar invite we emailed you. You can reschedule from that invite.</p>
            <div><Link href="/" className="btn">Back to the site</Link></div>
          </>
        ) : (
          <PickTime preferredTutor={row.preferred_tutor_name} subject={row.subject} calLink={calLink} name={row.name} email={row.email} id={row.id} sig={sig} />
        )}
      </main>
    </div>
  );
}
