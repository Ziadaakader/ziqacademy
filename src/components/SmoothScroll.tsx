"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";

// Inertial smooth scrolling on mouse and trackpad. Phones keep their native momentum scrolling.
// Off for visitors who prefer reduced motion, inside the editor preview, and on admin pages.
export default function SmoothScroll() {
  const path = usePathname();
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (reduce || coarse || window.self !== window.top || path.startsWith("/admin")) return;

    const lenis = new Lenis({
      lerp: 0.085, // each frame glides 8.5% of the remaining way: a soft, floaty landing
      wheelMultiplier: 0.8,
      smoothWheel: true,
    });
    (window as unknown as { __lenis?: Lenis }).__lenis = lenis;
    document.documentElement.classList.add("lenis");
    let raf = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      delete (window as unknown as { __lenis?: Lenis }).__lenis;
      lenis.destroy();
      document.documentElement.classList.remove("lenis");
    };
  }, [path]);
  return null;
}
