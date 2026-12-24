"use client";

import { useEffect, useRef } from "react";
import { tickData } from "./Logo";

// Opening scene. On desktop it pins to the screen while the 45 ticks of the logo light up as you scroll.
// On phones it is a normal block and the ticks light up as the hero scrolls away.
export default function HeroPin({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const lines = useRef<(SVGLineElement | null)[]>([]);
  const ticks = tickData(true);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = root.current;
    if (!el) return;
    let raf = 0;
    let target = 0;
    let current = -1;

    // Where the scroll is, 0 to 1 through the hero.
    const measure = () => {
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      target =
        total > 40
          ? Math.min(1, Math.max(0, -r.top / total))
          : Math.min(1, Math.max(0, -r.top / (r.height * 0.9)));
    };
    // Ease toward the target each frame, so the dial glides instead of jumping with every wheel notch.
    const frame = () => {
      raf = 0;
      if (current < 0) current = target;
      current += (target - current) * 0.14;
      if (Math.abs(target - current) < 0.0005) current = target;
      const lit = 3 + current * 42;
      lines.current.forEach((ln, i) => {
        if (ln) ln.style.opacity = String(Math.min(1, Math.max(0.14, lit - i)));
      });
      el.style.setProperty("--p", current.toFixed(4));
      if (current !== target) raf = requestAnimationFrame(frame);
    };
    const onScroll = () => {
      measure();
      if (!raf) raf = requestAnimationFrame(frame);
    };

    measure();
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section ref={root} className="hero-pin" id="top">
      <div className="hero-stick">
        <div className="hero-grid" aria-hidden="true" />
        <div className="wrap hero-row">
          <div className="hero-copy">{children}</div>
          <div className="dial-wrap">
            <svg className="dial" viewBox="0 0 120 120" role="img" aria-label="A dial of 45 ticks, one for each IB point">
              <g strokeWidth="3.4" strokeLinecap="round">
                {ticks.map((t, i) => (
                  <line
                    key={i}
                    ref={(n) => {
                      lines.current[i] = n;
                    }}
                    className="tick on"
                    x1={t.x1.toFixed(2)}
                    y1={t.y1.toFixed(2)}
                    x2={t.x2.toFixed(2)}
                    y2={t.y2.toFixed(2)}
                    stroke={t.color}
                  />
                ))}
              </g>
              <circle cx="60" cy="60" r="25" fill="#FFD84D" />
              <text x="60" y="69" textAnchor="middle" fontFamily="Bricolage Grotesque, sans-serif" fontWeight="700" fontSize="26" fill="#14213D">
                ??
              </text>
            </svg>
          </div>
        </div>
        <div className="scroll-hint" aria-hidden="true">Scroll</div>
      </div>
    </section>
  );
}
