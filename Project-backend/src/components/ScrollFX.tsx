"use client";

import { useEffect } from "react";

// Fades elements with class "rv" in as they scroll into view.
// Content is fully visible if JavaScript is off or the visitor prefers reduced motion.
export default function ScrollFX() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) return;

    const root = document.documentElement;
    root.classList.add("fx");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const t = e.target;
            t.classList.add("in");
            // Once revealed, drop the reveal delay so hover effects respond instantly.
            window.setTimeout(() => t.classList.add("done"), 1600);
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    document.querySelectorAll(".rv").forEach((el) => io.observe(el));

    // Spotlight on glow cards follows the pointer.
    let frame = 0;
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerType !== "mouse" || frame) return;
      const card = (ev.target as Element | null)?.closest?.(".glow") as HTMLElement | null;
      if (!card) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", ev.clientX - r.left + "px");
        card.style.setProperty("--my", ev.clientY - r.top + "px");
      });
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      if (frame) cancelAnimationFrame(frame);
      io.disconnect();
      root.classList.remove("fx");
    };
  }, []);
  return null;
}
