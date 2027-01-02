// Does a tutor's own subject list ("Maths AA SL", "English A: Language and Literature HL") cover a subject from the site?
function keyOf(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("math")) return "math";
  if (n.includes("english") || n.includes("language and lit")) return n.includes("language and lit") ? "language" : "english";
  if (n.includes("sport") || n.includes("sehs")) return "sport";
  return n.replace(/[^a-z ]/g, "").split(" ").filter(Boolean)[0] || n;
}
export function teachesSubject(tutorSubjects: string[], subjectName: string): boolean {
  const k = keyOf(subjectName);
  return tutorSubjects.some((s) => {
    const t = s.toLowerCase();
    return t.includes(k) || (k === "language" && t.includes("english")) || (k === "sport" && t.includes("sehs"));
  });
}
