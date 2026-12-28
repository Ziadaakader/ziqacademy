"use client";

import { useEffect, useRef, useState } from "react";

// A short, warm hello when someone arrives, like a person looking up and greeting you.
// What it says depends on whether they are new, returning, or have just refreshed. It is skipped for people who
// prefer reduced motion, for deep links, for the back button, for the editor preview and for admin pages.
// The decision is made by the small script in layout.tsx (so the page never flashes before it); this draws it.
export default function Welcome() {
  const [line, setLine] = useState("");
  const [state, setState] = useState<"off" | "in" | "out">("off");
  const box = useRef<HTMLDivElement>(null);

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
      window.setTimeout(() => setState("off"), 1150);
    };
    const t = window.setTimeout(() => finish(false), 2300);
    // someone who scrolls, taps or types wants to get in: let them straight away
    const ev = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    const skip = () => finish(true);
    ev.forEach((n) => window.addEventListener(n, skip, { capture: true, passive: true }));
    return () => { window.clearTimeout(t); ev.forEach((n) => window.removeEventListener(n, skip, { capture: true })); };
  }, []);

  // The circle that opens from the centre. Driven frame by frame so it is smooth in every browser.
  useEffect(() => {
    if (state !== "out" || !box.current) return;
    const el = box.current;
    const max = Math.hypot(window.innerWidth, window.innerHeight) * 0.62;
    const t0 = performance.now(), dur = 1100;
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      el.style.setProperty("--hole", (e * max).toFixed(1) + "px");
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [state]);

  if (state === "off") return null;
  return (
    <div className={"welcome " + state} aria-hidden="true" ref={box}>
      <b>
        {line.split(" ").map((w, i) => (
          <i className="hw" style={{ ["--i" as string]: i }} key={i}>{w}</i>
        ))}
      </b>
    </div>
  );
}
