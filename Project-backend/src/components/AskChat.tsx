"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { goAnchor } from "@/lib/goto";

type QA = { q: string; a: string };
type Msg = { from: "me" | "bot"; text: string; link?: boolean };

const STOP = new Set("a an the is are do you i to of in on for and or can my me what how it be we with at this that your".split(" "));
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w));

const stem = (w: string) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w);
const toks = (s: string) => words(s).map(stem);

// Pick the question that shares the most words with what was typed. Rare words count for more.
function best(q: string, faq: QA[]): QA | null {
  const w = new Set(toks(q));
  if (!w.size) return null;
  const docs = faq.map((f) => ({ f, qw: new Set(toks(f.q)), aw: new Set(toks(f.a)) }));
  const df = (x: string) => docs.filter((d) => d.qw.has(x) || d.aw.has(x)).length;
  let top: QA | null = null, score = 0;
  for (const d of docs) {
    let s = 0;
    for (const x of w) {
      const n = df(x);
      if (!n) continue;
      const weight = Math.log(1 + docs.length / n) ** 2;
      if (d.qw.has(x)) s += weight * 1.5; else if (d.aw.has(x)) s += weight;
    }
    if (s > score) { score = s; top = d.f; }
  }
  return score >= 1.5 ? top : null;
}

// The questions live in a chat at the bottom right. Cmd+K (Ctrl+K on Windows) opens it.
export default function AskChat({ faq }: { faq: QA[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [mac, setMac] = useState(true);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const hidden = pathname.startsWith("/admin");

  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform)), []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); }
      else if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  useEffect(() => { if (open) window.setTimeout(() => input.current?.focus(), 60); }, [open]);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" }); }, [msgs, busy]);

  const ask = useCallback((q: string, known?: QA) => {
    const question = q.trim();
    if (!question || busy) return;
    setMsgs((m) => [...m, { from: "me", text: question }]);
    setText(""); setBusy(true);
    const hit = known ?? best(question, faq);
    window.setTimeout(() => {
      setMsgs((m) => [...m, hit ? { from: "bot", text: hit.a } : { from: "bot", text: "I don’t have an answer for that yet. Book a free trial lesson and ask in person.", link: true }]);
      setBusy(false);
    }, 450);
  }, [busy, faq]);

  if (hidden) return null;
  const asked = new Set(msgs.filter((m) => m.from === "me").map((m) => m.text));
  const left = faq.filter((f) => !asked.has(f.q));

  return (
    <>
      <div className={"ask" + (open ? " is-open" : "")}>
        <span className="ask-tip" aria-hidden="true">Ask me anything<kbd>{mac ? "⌘K" : "Ctrl K"}</kbd></span>
        <button type="button" className="ask-orb" onClick={() => setOpen((o) => !o)} aria-label={open ? "Close questions" : "Ask me anything"} aria-expanded={open} aria-keyshortcuts="Meta+K Control+K">
          <span className="ask-edge" aria-hidden="true" />
          <i className="ask-dot" aria-hidden="true" />
          <svg className="ask-x" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" /></svg>
        </button>
      </div>
      {open && (
        <section className="ask-panel" role="dialog" aria-label="Questions" data-lenis-prevent>
          <header><b>Ask me anything</b><span>Quick answers about lessons</span></header>
          <div className="ask-list" ref={list} data-lenis-prevent>
            {msgs.length === 0 && <p className="ask-hi">Hi, ask a question or pick one below.</p>}
            {msgs.map((m, i) => (
              <div key={i} className={"ask-msg " + m.from}>
                {m.text}
                {m.link && <a href="/#contact" onClick={(e) => { if (location.pathname === "/") { e.preventDefault(); setOpen(false); goAnchor("contact"); } }}>Book a free trial</a>}
              </div>
            ))}
            {busy && <div className="ask-msg bot typing"><i /><i /><i /></div>}
          </div>
          {left.length > 0 && (
            <div className="ask-chips">
              {left.slice(0, 5).map((f, i) => <button type="button" key={i} onClick={() => ask(f.q, f)}>{f.q}</button>)}
            </div>
          )}
          <form onSubmit={(e) => { e.preventDefault(); ask(text); }}>
            <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a question" aria-label="Your question" maxLength={200} />
            <button type="submit" disabled={!text.trim() || busy}>Send</button>
          </form>
        </section>
      )}
    </>
  );
}
