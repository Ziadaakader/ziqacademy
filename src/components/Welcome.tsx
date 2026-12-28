"use client";

import { useEffect, useState } from "react";

// A short, warm hello when someone arrives, like a person looking up and greeting you.
// What it says depends on whether they are new, returning, or have just refreshed. It is skipped for people who
// prefer reduced motion, for deep links, for the back button, for the editor preview and for admin pages.
// The decision is made by the small script in layout.tsx (so the page never flashes before it); this draws it.
export default function Welcome() {
  const [line, setLine] = useState("");
  const [state, setState] = useState<"off" | "in" | "out">("off");

  useEffect(() => {
    const html = document.documentElement;
    const l = html.dataset.welcomeLine || "";
    if (!html.dataset.welcome || !l) { html.removeAttribute("data-welcome"); return; }
    setLine(l);
    setState("in");
    let done = false;
    const finish = (fast: boolean) => {
      if (done) return;
      done = true;
      setState("out");
      html.removeAttribute("data-welcome");
      window.setTimeout(() => setState("off"), fast ? 450 : 900);
    };
    const t = window.setTimeout(() => finish(false), 1900);
    // someone who scrolls, taps or types wants to get in: let them straight away
    const ev = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    const skip = () => finish(true);
    ev.forEach((n) => window.addEventListener(n, skip, { capture: true, passive: true }));
    return () => { window.clearTimeout(t); ev.forEach((n) => window.removeEventListener(n, skip, { capture: true })); };
  }, []);

  if (state === "off") return null;
  return (
    <div className={"welcome " + state} aria-hidden="true">
      <b>
        {line.split(" ").map((w, i) => (
          <i className="hw" style={{ ["--i" as string]: i }} key={i}>{w}</i>
        ))}
      </b>
    </div>
  );
}
