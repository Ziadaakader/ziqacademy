"use client";

// Small buttons beside a report: send a kind reminder, or mark it paid by hand (cash or bank transfer).
export default function ReportActions({ id, name, canRemind, compact = false }: { id: string; name: string; canRemind: boolean; compact?: boolean }) {
  const btn = (action: string, label: string, ask: string) => (
    <form action="/api/admin/reports" method="post" onSubmit={(e) => { if (!window.confirm(ask)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
      <button className="btn small" type="submit">{label}</button>
    </form>
  );
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {canRemind && btn("remind", "Send reminder", `Email ${name || "the student"} a friendly payment reminder with the link and price?`)}
      {!compact && btn("paid", "Mark as paid", `Mark ${name || "this"} as paid (for example cash or bank transfer)?`)}
    </div>
  );
}
