"use client";

import { useEffect, useRef } from "react";

// A small dot replaces the arrow on mice and trackpads. It trails the pointer a little,
// grows over links and buttons, and shrinks while you press. Touch screens keep their normal behaviour.
export default function DotCursor() {
  const dot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || /[?&]embed=1/.test(location.search)) return;
    const el = dot.current!;
    const root = document.documentElement;
    root.classList.add("dot-cursor");
    let x = -100, y = -100, cx = -100, cy = -100, size = 10, target = 10, raf = 0, shown = false;
    const SEL = "a, button, [role='button'], summary, label[for], .drum-item .profile-action, [data-cursor]";
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      x = e.clientX; y = e.clientY;
      if (!shown) { shown = true; cx = x; cy = y; el.style.opacity = "1"; }
      const t = e.target as Element | null;
      const hit = t?.closest?.(SEL) as HTMLElement | null;
      const inNav = !!t?.closest?.(".nav-links");
      target = inNav ? 6 : hit ? 38 : 10;
      el.dataset.over = hit && !inNav ? "1" : "";
    };
    const leave = () => { shown = false; el.style.opacity = "0"; };
    const down = () => { target = Math.max(5, target * 0.6); };
    const up = () => { target = 10; };
    const tick = () => {
      const k = reduce ? 1 : 0.28;
      cx += (x - cx) * k; cy += (y - cy) * k; size += (target - size) * 0.22;
      el.style.transform = `translate3d(${cx - size / 2}px,${cy - size / 2}px,0)`;
      el.style.width = el.style.height = size + "px";
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    return () => {
      cancelAnimationFrame(raf);
      root.classList.remove("dot-cursor");
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
    };
  }, []);
  return <div ref={dot} className="dotc" aria-hidden="true" />;
}
