"use client";

import { useState } from "react";
import Link from "next/link";

function calUrl(link: string, p: { name: string; email: string }) {
  const l = link.trim().replace(/^https?:\/\/(www\.)?cal\.com\//, "").replace(/^\/+|\/+$/g, "");
  if (!l) return "";
  const q = new URLSearchParams({ embed: "true", layout: "month_view", theme: "dark", name: p.name, email: p.email });
  return `https://cal.com/${l}?${q.toString()}`;
}

// The calendar step on its own, for people who come back from the reminder email.
export default function PickTime({ calLink, name, email, id, sig }: { calLink: string; name: string; email: string; id: string; sig: string }) {
  const [noTime, setNoTime] = useState<"idle" | "sending" | "sent">("idle");
  const embed = calUrl(calLink, { name, email });
  return (
    <div className="page-in" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <h1 style={{ fontSize: 40 }}>Pick a time</h1>
      <p style={{ margin: 0, lineHeight: 1.6 }}>
        Hi {name.split(/\s+/)[0] || "there"}, your details are already saved. Choose a time that suits you and it goes straight into your tutor&apos;s calendar.
      </p>
      {embed && <iframe title="Pick a time" src={embed} style={{ width: "100%", height: 720, border: "1px solid var(--line)", borderRadius: 16, background: "transparent" }} />}
      {noTime === "sent" ? (
        <div role="status" style={{ padding: 16, border: "1px solid var(--line)", borderRadius: 12, lineHeight: 1.6 }}>
          <b>Got it.</b> Your tutor will contact you by email or phone to find a time that suits you.
        </div>
      ) : (
        <button
          type="button"
          className="btn"
          disabled={noTime === "sending"}
          onClick={async () => {
            setNoTime("sending");
            try { await fetch("/api/free-session/no-time", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, id, sig }) }); } catch {}
            setNoTime("sent");
          }}
        >
          {noTime === "sending" ? "Sending..." : "None of these times suit me"}
        </button>
      )}
      <div><Link href="/" className="btn quiet">Back to the site</Link></div>
    </div>
  );
}
