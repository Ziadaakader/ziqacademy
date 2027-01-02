"use client";

import { useEffect, useState } from "react";

export type Tab = { id: string; label: string; icon: string; count?: number; calm?: boolean; sub?: string; node: React.ReactNode };

const ICONS: Record<string, string> = {
  home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  inbox: "M3 13l3-8h12l3 8v6H3v-6zm0 0h5l1 3h6l1-3h5",
  doc: "M7 3h7l5 5v13H7V3zm7 0v5h5M10 13h6M10 17h6",
  people: "M16 11a4 4 0 100-8 4 4 0 000 8zM3 21c0-4 3-7 7-7h2c4 0 7 3 7 7M8 11a3 3 0 100-6",
  card: "M3 6h18v12H3V6zm0 4h18M7 15h4",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.5-7 8-7s8 3 8 7",
  cal: "M4 6h16v14H4V6zm0 4h16M8 3v5M16 3v5",
};

// The admin's frame: a side menu on wide screens, a swipeable tab row on phones. One section shows at a time,
// the address remembers which (#free, #reports...), and every section keeps its typing when you switch away.
export default function AdminShell({ tabs, builderHref, title = "Admin", footer }: { tabs: Tab[]; builderHref?: string; title?: string; footer?: React.ReactNode }) {
  const ids = tabs.map((t) => t.id);
  const [active, setActive] = useState(ids[0]);

  useEffect(() => {
    const read = () => { const h = location.hash.replace("#", ""); if (ids.includes(h)) setActive(h); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (id: string) => { setActive(id); history.replaceState(null, "", "#" + id); window.scrollTo({ top: 0, behavior: "smooth" }); };
  // lets the cards inside a section jump to another one
  useEffect(() => {
    const h = (e: Event) => { const t = (e.target as HTMLElement).closest("[data-go]") as HTMLElement | null; if (t) go(t.dataset.go || ids[0]); };
    document.addEventListener("click", h);
    return () => document.removeEventListener("click", h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="cp wrap">
      {/* Phones: the title and the small buttons sit in a bar at the top, the sections in a bar at the bottom. */}
      <div className="cp-bar glass">
        <strong>{title}</strong>
        <div className="cp-bar-acts">
          {builderHref && <a className="btn small" href={builderHref}>Builder</a>}
          {footer}
        </div>
      </div>
      <nav className="cp-side glass" aria-label={title + " sections"} role="tablist">
        <h1>{title}</h1>
        {tabs.map((t) => (
          <button key={t.id} role="tab" id={"tab-" + t.id} aria-selected={active === t.id} aria-controls={"panel-" + t.id} className="cp-tab" onClick={() => go(t.id)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[t.icon] || ICONS.home} /></svg>
            <span className="lbl"><span className="label">{t.label}</span>{t.sub ? <span className="sub">{t.sub}</span> : null}</span>
            {t.count ? <span className={"count" + (t.calm ? " calm" : "")}>{t.count}</span> : null}
          </button>
        ))}
        {builderHref && <a className="btn small" href={builderHref}>Open the builder</a>}
        {footer}
      </nav>
      <div className="cp-main">
        {tabs.map((t) => (
          <section key={t.id} role="tabpanel" id={"panel-" + t.id} aria-labelledby={"tab-" + t.id} className="cp-panel" hidden={active !== t.id}>
            {t.node}
          </section>
        ))}
      </div>
    </div>
  );
}
