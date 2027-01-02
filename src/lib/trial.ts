import { qualified, teachesSubject } from "@/lib/subjectmatch";

export type TrialPreference = { id: string; name: string; subject: string };
export const isTutorId = (id: unknown): id is string =>
  typeof id === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

export function trialUrl(tutorId: string, subject: string) {
  return "/book/free?" + new URLSearchParams({ tutorId, subject }).toString();
}

type Candidate = { id: string; name: string; visible: boolean; wwcc_status: string; subjects: string[] };
export function trialPreference(tutor: Candidate | null, id: string, requested: string): TrialPreference | null {
  const subject = qualified(requested);
  if (!subject || !isTutorId(id) || !tutor || tutor.id !== id.toLowerCase() ||
      tutor.visible !== true || tutor.wwcc_status !== "verified" ||
      !Array.isArray(tutor.subjects) || !teachesSubject(tutor.subjects, subject)) return null;
  return { id: tutor.id, name: tutor.name, subject };
}
