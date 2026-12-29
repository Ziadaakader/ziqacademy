"use client";

import { useState } from "react";

// The saved email is only loaded once you open it, so the admin page stays light and quick.
export default function EmailPreview({ html }: { html: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary style={{ cursor: "pointer" }}>See the email exactly as the student got it</summary>
      {open && <iframe title="Report email" srcDoc={html} sandbox="" style={{ width: "100%", height: 760, border: "1px solid var(--line)", borderRadius: 12, background: "#fff", marginTop: 8 }} />}
    </details>
  );
}
