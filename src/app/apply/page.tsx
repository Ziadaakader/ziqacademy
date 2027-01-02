import Backdrop from "@/components/Backdrop";
import { getContent } from "@/lib/content";
import ApplyForm from "./ApplyForm";
import { coursesFrom } from "@/lib/levels";

export const dynamic = "force-dynamic";

export default async function Apply() {
  const c = await getContent("published");
  const courses = coursesFrom(c.subjects);
  return (
    <div className="ui">
    <Backdrop />
    <main className="wrap page-in" style={{ paddingBlock: 48, maxWidth: 720, display: "flex", flexDirection: "column", gap: 20 }}>
      <h1 style={{ fontSize: 40 }}>Apply to tutor</h1>
      <p className="muted" style={{ margin: 0 }}>
        We list IB tutors who hold a valid Working with Children Check. Fill this in and we will check your card on the
        Service Victoria status checker, then email you. You will not appear on the site until your check is verified.
      </p>
      <ApplyForm courses={courses} />
    </main>
    </div>
  );
}
