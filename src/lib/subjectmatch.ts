// Does a tutor's own subject list ("IB Maths AA HL", "English A: Language and Literature SL") cover a subject from the site?
// Optional level: only tutors who can teach that level match.
import { parseSubject, type Level } from "@/lib/levels";

function keyOf(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("math")) return "math";
  if (n.includes("english") || n.includes("language and lit")) return n.includes("language and lit") ? "language" : "english";
  if (n.includes("sport") || n.includes("sehs")) return "sport";
  return n.replace(/[^a-z ]/g, "").split(" ").filter(Boolean)[0] || n;
}
export function teachesSubject(tutorSubjects: string[], subjectName: string, level?: Level | ""): boolean {
  const k = keyOf(subjectName);
  return tutorSubjects.some((s) => {
    const t = s.toLowerCase();
    const same = t.includes(k) || (k === "language" && t.includes("english")) || (k === "sport" && t.includes("sehs"));
    // With a level, each saved entry counts on its own: "IB Chemistry HL" only counts for HL.
    return same && (!level || parseSubject(s).level === level);
  });
}
