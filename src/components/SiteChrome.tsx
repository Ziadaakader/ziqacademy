"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SCENE_ANCHOR, normalize, type NavItem, type Theme } from "@/lib/cms";
import { goAnchor } from "@/lib/goto";
import AskChat from "@/components/AskChat";
import DotCursor from "@/components/DotCursor";

type Chrome = { nav: NavItem[]; theme: Theme; footer: string; faq: { q: string; a: string }[] };

const hashOf = (href: string) => (href.includes("#") ? href.split("#")[1] : "");
const pathOf = (href: string) => href.split("#")[0] || "/";

function Arrow() {
  return (
    <svg className="nl-arrow" width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path d="M3 11L11 3M5 3h6v6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Header, theme colours and footer. Everything in it can be edited in the builder, and
// the preview inside the builder sends changes here as you type.
export default function SiteChrome({ initial, children }: { initial: Chrome; children: React.ReactNode }) {
  const [chrome, setChrome] = useState<Chrome>(initial);
  const pathname = usePathname();
  const [hashActive, setHashActive] = useState("");
  const [open, setOpen] = useState(false);
  const links = useRef<HTMLDivElement>(null);
  const [dot, setDot] = useState<{ x: number; on: boolean }>({ x: 0, on: false });
  const [hov, setHov] = useState<number | null>(null);

  // live preview from the builder
  useEffect(() => {
    if (window.self === window.top || !/[?&]embed=1/.test(location.search)) return;
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.t !== "doc" || !e.data.doc?.hero) return;
      const d = normalize(e.data.doc);
      setChrome({ nav: d.nav, theme: d.theme, footer: d.site.footer, faq: d.faq });
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  // which anchor is on screen: story scene first, then whichever section is nearest the top
  useEffect(() => {
    if (pathname !== "/") { setHashActive(""); return; }
    const hashes = chrome.nav.map((n) => hashOf(n.href)).filter(Boolean);
    let raf = 0;
    const compute = () => {
      raf = 0;
      const wrap = document.querySelector(".story-wrap");
      const storyOn = document.documentElement.classList.contains("story-on");
      let active = "";
      const navH = (document.querySelector(".nav") as HTMLElement | null)?.offsetHeight ?? 80;
      let inStory = false;
      if (storyOn && wrap) {
        const r = wrap.getBoundingClientRect();
        inStory = r.top <= navH + 6 && r.bottom > navH + 60;
        if (inStory) active = SCENE_ANCHOR[(window as unknown as { __storyScene?: number }).__storyScene ?? 0] ?? "";
      }
      if (!inStory) {
        let best = -1e9;
        for (const h of hashes) {
          const el = document.getElementById(h);
          if (!el || !el.getClientRects().length) continue;
          const top = el.getBoundingClientRect().top;
          if (top <= window.innerHeight * 0.45 && top > best) { best = top; active = h; }
        }
      }
      setHashActive(hashes.includes(active) ? active : "");
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(compute); };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("story:scene", schedule);
    const t = window.setInterval(schedule, 700); // catches content that appears late
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.clearInterval(t);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("story:scene", schedule);
    };
  }, [pathname, chrome.nav]);

  const isActive = useCallback((n: NavItem) => {
    const h = hashOf(n.href);
    if (h) return pathname === "/" && hashActive === h;
    const p = pathOf(n.href);
    return p === "/" ? false : pathname === p || pathname.startsWith(p + "/");
  }, [pathname, hashActive]);

  // the dot slides under the active link
  const place = useCallback(() => {
    const box = links.current;
    const el = hov != null ? box?.querySelectorAll<HTMLElement>("a")[hov] : box?.querySelector<HTMLElement>("a[data-active='1']");
    if (!box || !el) { setDot((d) => (d.on ? { ...d, on: false } : d)); return; }
    const b = box.getBoundingClientRect(), r = el.getBoundingClientRect();
    setDot({ x: r.left - b.left + r.width / 2 - 3, on: true });
  }, [hov]);
  useLayoutEffect(() => { place(); }, [place, hashActive, pathname, chrome.nav]);
  useEffect(() => {
    const ro = new ResizeObserver(place);
    if (links.current) ro.observe(links.current);
    document.fonts?.ready.then(place);
    window.addEventListener("resize", place);
    return () => { ro.disconnect(); window.removeEventListener("resize", place); };
  }, [place]);

  // arriving from another page with #something in the address
  useEffect(() => {
    if (pathname !== "/" || !location.hash) return;
    const h = location.hash.slice(1);
    let tries = 0;
    const t = window.setInterval(() => { if (goAnchor(h) || ++tries > 30) window.clearInterval(t); }, 100);
    return () => window.clearInterval(t);
  }, [pathname]);

  const onNav = (e: React.MouseEvent, n: NavItem) => {
    setOpen(false);
    const h = hashOf(n.href), p = pathOf(n.href);
    if (p !== "/" || pathname !== "/") return; // ordinary navigation
    e.preventDefault();
    if (!h) { window.scrollTo({ top: 0, behavior: "smooth" }); history.replaceState(null, "", "/"); return; }
    // On a phone the open menu makes the bar taller, which changes the page's measurements. Close it first and
    // let the layout settle, otherwise the jump is calculated from the wrong sizes and lands on the wrong part.
    if (open) {
      window.setTimeout(() => { if (goAnchor(h)) history.replaceState(null, "", "/#" + h); }, 160);
      return;
    }
    if (goAnchor(h)) history.replaceState(null, "", "/#" + h);
  };

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  useEffect(() => setOpen(false), [pathname]);

  const t = chrome.theme;
  return (
    <>
      <style>{`:root{--bg:${t.bg};--yellow:${t.accent};--paper:${t.paper};--stage-blue:${t.blue}}`}</style>
      <header className="nav">
        <div className="nav-inner">
          <Link href="/" className="brand" aria-label="ZIQ Academy home" onClick={(e) => onNav(e, { label: "", href: "/", arrow: false })}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="brand-dark" src="/brand/ziq-dark-clear.svg" alt="ZIQ Academy" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="brand-light" src="/brand/ziq-light.svg" alt="" aria-hidden="true" />
          </Link>
          <nav className="nav-links" aria-label="Main" ref={links} onMouseLeave={() => setHov(null)}>
            {chrome.nav.filter((n) => n.href !== "/apply").map((n, i) => {
              const on = isActive(n);
              return (
                <Link key={i} href={n.href} data-active={on ? "1" : undefined} aria-current={on ? "true" : undefined} onMouseEnter={() => setHov(i)} onFocus={() => setHov(i)} onBlur={() => setHov(null)} onClick={(e) => onNav(e, n)}>
                  {n.label}{n.arrow && <Arrow />}
                </Link>
              );
            })}
            <span className="nav-dot" aria-hidden="true" style={{ transform: `translateX(${dot.x}px)`, opacity: dot.on ? 1 : 0 }} />
          </nav>
          <Link href="/book/free" className="nav-cta">Book a free trial</Link>
          <button type="button" className="nav-burger" aria-expanded={open} aria-controls="nav-sheet" onClick={() => setOpen((o) => !o)}>
            {open ? "Close" : "Menu"}
          </button>
        </div>
        {open && (
          <div id="nav-sheet" className="nav-sheet">
            {chrome.nav.filter((n) => n.href !== "/apply").map((n, i) => (
              <Link key={i} href={n.href} data-active={isActive(n) ? "1" : undefined} onClick={(e) => onNav(e, n)}>
                <i aria-hidden="true" />{n.label}{n.arrow && <Arrow />}
              </Link>
            ))}
          </div>
        )}
      </header>
      {children}
      <DotCursor />
      <AskChat faq={chrome.faq} />
      <footer className="foot">
        <div className="wrap foot-inner">
          <div className="brand" style={{ gap: 10 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/ziq-logo-transparent.svg" alt="ZIQ Academy" style={{ width: 110, height: "auto", display: "block", background: "none" }} />
          </div>
          <div className="muted" style={{ fontSize: 14 }}>
            {chrome.footer} · <Link href="/privacy">Privacy</Link> · <Link href="/apply">Become a tutor</Link>
          </div>
        </div>
      </footer>
    </>
  );
}
