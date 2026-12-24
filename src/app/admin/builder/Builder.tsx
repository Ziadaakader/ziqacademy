"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BLOCK_TYPES, DEFAULT_THEME, TYPE_INFO, newBlock, uid, type Block, type BlockType, type CEl, type Doc } from "@/lib/cms";
import { BuilderCtx, TextF, AreaF, type Ctx } from "./fields";
import { BlockInspector, ElInspector } from "./Inspector";
import { PagesPanel, SitePanel, StoryPanel, type PageRow } from "./Panels";
import { get, set as setPath } from "./util";
import "./builder.css";

type Sel = { id: string | null; el: string | null };
type Tab = "layout" | "story" | "site" | "pages";
type Device = "desktop" | "tablet" | "mobile";
const WIDTHS: Record<Device, number> = { desktop: 1280, tablet: 820, mobile: 390 };
const SCENES = ["Start", "The problem", "Find it", "Rebuild", "Subjects", "Your tutor", "How you start", "Pricing", "Contact"];
const STORY_GROUP: Record<string, string> = { hero: "hero", caps: "caps", subjects: "subjects", results: "results", labels: "results", tutor: "tutor", steps: "steps", prices: "prices", pricingIntro: "prices", cta: "closing", endnote: "closing" };
const STORY_SCENE: Record<string, number> = { hero: 0, caps: 1, subjects: 4, results: 5, labels: 5, tutor: 5, steps: 6, prices: 7, pricingIntro: 7, cta: 8, endnote: 8 };

const blocksOf = (d: Doc) => d.blocks;
const titleOf = (b: Block) => {
  const p = b.p;
  const t = String(p.title || p.text || p.label || p.heading || "").replace(/\s+/g, " ").trim();
  return t ? t.slice(0, 30) : TYPE_INFO[b.type].label;
};

function cloneBlock(b: Block): Block {
  const c: Block = JSON.parse(JSON.stringify(b));
  c.id = uid();
  if (c.type === "canvas") c.p.els = (c.p.els as CEl[]).map((e) => ({ ...e, id: uid("e") }));
  if (c.style.anchor) c.style.anchor = "";
  return c;
}

export default function Builder() {
  const [key, setKey] = useState("home");
  const [doc, setDoc] = useState<Doc | null>(null);
  const docRef = useRef<Doc | null>(null);
  const keyRef = useRef("home");
  const [saved, setSaved] = useState("");
  const [live, setLive] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const [pages, setPages] = useState<PageRow[]>([]);
  const [sel, setSel] = useState<Sel>({ id: null, el: null });
  const [tab, setTab] = useState<Tab>("layout");
  const [device, setDevice] = useState<Device>("desktop");
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [scene, setScene] = useState(0);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ hero: true });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [frameReady, setFrameReady] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [box, setBox] = useState({ w: 900, h: 700 });
  const frame = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const scrollOnSelect = useRef(false);
  const hist = useRef({ past: [] as string[], future: [] as string[], tag: "", t: 0 });
  const [, bump] = useState(0);

  const home = key === "home";

  // ---------- document changes, with undo and redo
  const commit = useCallback((d: Doc) => { docRef.current = d; setDoc(d); }, []);
  const update = useCallback((fn: (d: Doc) => void, tag?: string) => {
    const cur = docRef.current; if (!cur) return;
    const next = structuredClone(cur);
    fn(next);
    const h = hist.current, now = Date.now();
    if (!(tag && h.tag === tag && now - h.t < 900)) { h.past.push(JSON.stringify(cur)); if (h.past.length > 120) h.past.shift(); }
    h.tag = tag ?? ""; h.t = now; h.future = [];
    commit(next);
  }, [commit]);
  const undo = useCallback(() => { const h = hist.current; const p = h.past.pop(); if (!p || !docRef.current) return; h.future.push(JSON.stringify(docRef.current)); h.tag = ""; commit(JSON.parse(p)); bump((n) => n + 1); }, [commit]);
  const redo = useCallback(() => { const h = hist.current; const n = h.future.pop(); if (!n || !docRef.current) return; h.past.push(JSON.stringify(docRef.current)); h.tag = ""; commit(JSON.parse(n)); bump((x) => x + 1); }, [commit]);

  // ---------- loading and saving
  const loadList = useCallback(async () => {
    try { const r = await fetch("/api/admin/content?list=1"); const j = await r.json(); setPages(j.pages ?? []); } catch { /* ignore */ }
  }, []);
  const load = useCallback(async (k: string) => {
    setLoading(true); setErr(""); setFrameReady(false);
    try {
      const r = await fetch("/api/admin/content?key=" + encodeURIComponent(k));
      const j = await r.json();
      if (!r.ok) throw new Error(j.error === "missing-table" ? "missing-table" : j.error || "Could not load");
      keyRef.current = k; setKey(k);
      hist.current = { past: [], future: [], tag: "", t: 0 };
      commit(j.draft); setSaved(JSON.stringify(j.draft)); setLive(j.published ? JSON.stringify(j.published) : null);
      setSel({ id: null, el: null }); setStatus("idle"); setConfirmDiscard(false);
      if (k !== "home" && tab === "story") setTab("layout");
    } catch (e) { setErr(e instanceof Error ? e.message : "Could not load"); }
    setLoading(false);
  }, [commit, tab]);
  useEffect(() => { load("home"); loadList(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const dirty = !!doc && JSON.stringify(doc) !== saved;
  const unpublished = !!doc && JSON.stringify(doc) !== live;

  const save = useCallback(async (publish: boolean) => {
    const d = docRef.current; if (!d) return false;
    const sent = JSON.stringify(d), k = keyRef.current;
    setStatus("saving"); setErr("");
    try {
      const r = await fetch("/api/admin/content", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: publish ? "publish" : "save", key: k, content: d }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Could not save");
      if (k !== keyRef.current) return true;
      const norm = JSON.stringify(j.content);
      const same = JSON.stringify(docRef.current) === sent;
      if (same) { docRef.current = j.content; setDoc(j.content); }
      const stored = same ? norm : sent;
      setSaved(stored); if (publish) setLive(stored);
      setStatus("saved"); loadList();
      return true;
    } catch (e) { setStatus("error"); setErr(e instanceof Error ? e.message : "Could not save"); return false; }
  }, [loadList]);

  useEffect(() => {
    if (!doc || loading || status === "saving") return;
    if (JSON.stringify(doc) === saved) return;
    const t = setTimeout(() => save(false), 2500);
    return () => clearTimeout(t);
  }, [doc, saved, loading, status, save]);
  useEffect(() => {
    const f = (e: BeforeUnloadEvent) => { if (docRef.current && JSON.stringify(docRef.current) !== saved) e.preventDefault(); };
    window.addEventListener("beforeunload", f);
    return () => window.removeEventListener("beforeunload", f);
  }, [saved]);

  const openKey = async (k: string) => {
    if (k === keyRef.current) return;
    if (docRef.current && JSON.stringify(docRef.current) !== saved) await save(false);
    await load(k);
  };
  const discard = async () => {
    const r = await fetch("/api/admin/content", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "discard", key }) });
    const j = await r.json();
    if (!r.ok) { setErr(j.error || "Could not discard"); return; }
    await load(key); loadList();
  };
  const createPage = async (title: string, slug: string) => {
    const r = await fetch("/api/admin/content", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create", slug, title }) });
    const j = await r.json();
    if (!r.ok) return j.error || "Could not create";
    await loadList(); await openKey("page:" + slug); setTab("layout");
    return null;
  };
  const deletePage = async (slug: string) => {
    const r = await fetch("/api/admin/content", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete", key: "page:" + slug }) });
    if (!r.ok) { setErr((await r.json()).error || "Could not delete"); return; }
    if (keyRef.current === "page:" + slug) await load("home");
    loadList();
  };

  // ---------- helpers for the editing panels
  const blocks: Block[] = doc ? blocksOf(doc) : [];
  const bIdx = sel.id && sel.id !== "story" ? blocks.findIndex((b) => b.id === sel.id) : -1;
  const eIdx = bIdx >= 0 && sel.el ? (blocks[bIdx].p.els as CEl[] | undefined)?.findIndex((e) => e.id === sel.el) ?? -1 : -1;

  const select = useCallback((s: Sel, scroll = false) => { scrollOnSelect.current = scroll; setSel(s); }, []);

  const addBlock = (type: BlockType) => {
    const nb = newBlock(type);
    update((d) => { const at = bIdx >= 0 ? bIdx + 1 : d.blocks.length; d.blocks.splice(at, 0, nb); });
    select({ id: nb.id, el: null }, true); setPaletteOpen(false); setRightOpen(true);
  };
  const dupBlock = (i: number) => { const nb = cloneBlock(blocks[i]); update((d) => { d.blocks.splice(i + 1, 0, nb); }); select({ id: nb.id, el: null }, true); };
  const delBlock = (i: number) => { update((d) => { d.blocks.splice(i, 1); }); setSel({ id: null, el: null }); };
  const moveBlock = (from: number, to: number) => { if (to < 0 || to >= blocks.length || from === to) return; update((d) => { const [x] = d.blocks.splice(from, 1); d.blocks.splice(to, 0, x); }); };
  const dupEl = (bi: number, ei: number) => {
    const ne = { ...structuredClone(blocks[bi].p.els[ei] as CEl), id: uid("e") }; ne.x += 24; ne.y += 24; ne.name = ne.name ? ne.name + " copy" : "";
    update((d) => { (d.blocks[bi].p.els as CEl[]).splice(ei + 1, 0, ne); }); setSel({ id: blocks[bi].id, el: ne.id });
  };
  const delEl = (bi: number, ei: number) => { update((d) => { (d.blocks[bi].p.els as CEl[]).splice(ei, 1); }); setSel({ id: blocks[bi].id, el: null }); };

  const ctx: Ctx = useMemo(() => {
    const anchors = blocks.map((b) => b.style.anchor).filter(Boolean).map((a) => "/#" + a);
    const links = Array.from(new Set(["/", "/tutors", "/apply", "/privacy", "/#subjects", "/#tutor", "/#how", "/#pricing", "/#contact", ...anchors, ...pages.map((p) => "/p/" + p.slug)]));
    const th = doc && "theme" in doc ? doc.theme : DEFAULT_THEME;
    const colors = Array.from(new Set([th.bg, th.blue, th.accent, th.paper, "#ffffff", "#0b1533", "#14234a", "#4a66ff", "#9fadcf"]));
    return {
      doc, links, colors,
      set: (path, value, tag) => update((d) => setPath(d, path, value), tag),
      arr: (path, fn) => update((d) => { const a = get(d, path); if (Array.isArray(a)) fn(a); }),
    };
  }, [doc, pages, update, blocks]);

  // ---------- talking to the preview
  const post = useCallback((m: Record<string, unknown>) => frame.current?.contentWindow?.postMessage(m, location.origin), []);
  useEffect(() => { if (frameReady && doc) post({ t: "doc", doc }); }, [doc, frameReady, post]);
  useEffect(() => {
    if (!frameReady) return;
    post({ t: "select", id: sel.id, el: sel.el, scroll: scrollOnSelect.current });
    scrollOnSelect.current = false;
  }, [sel, frameReady, post]);
  const go = useCallback((n: number) => { post({ t: "go", scene: n }); setScene(n); }, [post]);

  const R = useRef({ sel, bIdx, eIdx, blocks });
  R.current = { sel, bIdx, eIdx, blocks };
  const handleKey = useCallback((k: { key: string; meta: boolean; shift: boolean; alt: boolean }) => {
    const { sel: s, bIdx: bi, eIdx: ei } = R.current;
    const key = k.key.toLowerCase();
    if (k.meta && key === "z") { k.shift ? redo() : undo(); return; }
    if (k.meta && key === "y") { redo(); return; }
    if (k.meta && key === "s") { save(false); return; }
    if (k.meta && key === "d") { if (bi >= 0 && ei >= 0) dupEl(bi, ei); else if (bi >= 0) dupBlock(bi); return; }
    if (key === "escape") { if (s.el) setSel({ id: s.id, el: null }); else setSel({ id: null, el: null }); return; }
    if (key === "delete" || key === "backspace") { if (bi >= 0 && ei >= 0) delEl(bi, ei); else if (bi >= 0) delBlock(bi); return; }
    if (key.startsWith("arrow") && bi >= 0 && ei >= 0) {
      const n = k.shift ? 10 : 1, dx = key === "arrowleft" ? -n : key === "arrowright" ? n : 0, dy = key === "arrowup" ? -n : key === "arrowdown" ? n : 0;
      update((d) => { const e = (d.blocks[bi].p.els as CEl[])[ei]; e.x += dx; e.y += dy; }, "nudge:" + s.el);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [undo, redo, save, update]);
  const keyRef2 = useRef(handleKey); keyRef2.current = handleKey;

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow || !e.data) return;
      const m = e.data;
      if (m.t === "ready") setFrameReady(true);
      else if (m.t === "select") { setSel({ id: m.id ?? null, el: m.el ?? null }); if (m.id) setRightOpen(true); }
      else if (m.t === "scene") setScene(m.i);
      else if (m.t === "focus") focusField(m.f);
      else if (m.t === "key") keyRef2.current(m);
      else if (m.t === "patch") {
        update((d) => {
          const b = d.blocks.find((x) => x.id === m.id); if (!b) return;
          if (m.el) { const el = (b.p.els as CEl[]).find((x) => x.id === m.el); if (el) (el as unknown as Record<string, unknown>)[m.path] = m.value; }
          else setPath(b.p, m.path, m.value);
        });
      } else if (m.t === "patchEl") {
        update((d) => {
          const b = d.blocks.find((x) => x.id === m.id); const el = (b?.p.els as CEl[] | undefined)?.find((x) => x.id === m.el);
          if (el) Object.assign(el, m.patch);
        }, "el:" + m.el);
        if (m.final) hist.current.tag = "";
      }
    };
    window.addEventListener("message", onMsg);
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input,textarea,select,[contenteditable]")) { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(false); } return; }
      const k = e.key.toLowerCase(), meta = e.metaKey || e.ctrlKey;
      if ((meta && ["z", "y", "d", "s"].includes(k)) || ["delete", "backspace", "escape"].includes(k) || k.startsWith("arrow")) {
        if (!meta && k.startsWith("arrow") && R.current.eIdx < 0) return;
        e.preventDefault(); keyRef2.current({ key: e.key, meta, shift: e.shiftKey, alt: e.altKey });
      }
    };
    window.addEventListener("keydown", onKey);
    const onSelEl = (e: Event) => {
      const { block, index } = (e as CustomEvent<{ block: string; index: number }>).detail;
      const b = docRef.current?.blocks.find((x) => x.id === block); const el = (b?.p.els as CEl[] | undefined)?.[index];
      if (el) setSel({ id: block, el: el.id });
    };
    window.addEventListener("bd:select-el", onSelEl);
    return () => { window.removeEventListener("message", onMsg); window.removeEventListener("keydown", onKey); window.removeEventListener("bd:select-el", onSelEl); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [update, save]);

  // click text in the preview, land on its box in the Story tab
  const focusField = useCallback((f: string) => {
    const root = f.split(".")[0];
    setTab("story"); setLeftOpen(true);
    setOpenGroups((g) => ({ ...g, [STORY_GROUP[root] ?? root]: true }));
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent("bd:focus", { detail: f }));
      setTimeout(() => {
        const el = document.querySelector<HTMLElement>(`[data-field="${CSS.escape(f)}"]`);
        el?.scrollIntoView({ block: "center", behavior: "smooth" }); el?.focus();
      }, 80);
    }, 60);
  }, []);

  // ---------- preview sizing
  useEffect(() => {
    const el = stage.current; if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el); setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, [leftOpen, rightOpen, loading]);
  const W = WIDTHS[device];
  const scale = Math.min(1, Math.max(0.2, (box.w - 32) / W));
  const frameH = Math.max(300, (box.h - 32) / scale);
  const src = home ? "/?preview=draft&embed=1" : `/p/${key.slice(5)}?preview=draft&embed=1`;

  // ---------- screens
  if (err === "missing-table") return (
    <div className="bd bd-center"><div className="bd-card"><h2>One setup step is missing</h2><p>The <code>site_content</code> table does not exist in Supabase yet. Open Supabase, go to <b>SQL Editor</b>, paste the contents of <code>supabase/site_content.sql</code> from your project, press <b>Run</b>, then reload this page.</p><p><Link href="/admin" className="btn">Back to admin</Link></p></div></div>
  );
  if (!doc) return <div className="bd bd-center"><div className="bd-card">{err ? <><h2>Could not open the builder</h2><p className="err">{err}</p><Link href="/admin" className="btn">Back to admin</Link></> : <p>Opening the builder…</p>}</div></div>;

  const statusText = status === "saving" ? "Saving…" : status === "error" ? "Could not save" : dirty ? "Unsaved changes" : status === "saved" ? "Draft saved" : "Draft up to date";
  const selB = bIdx >= 0 ? blocks[bIdx] : null;

  return (
    <BuilderCtx.Provider value={ctx}>
      <div className="bd">
        <datalist id="bd-links">{ctx.links.map((l) => <option key={l} value={l} />)}</datalist>
        <header className="bd-top">
          <div className="bd-l">
            <Link href="/admin" className="bd-back" title="Back to admin">‹ Admin</Link>
            <select className="bd-page" value={key} onChange={(e) => openKey(e.target.value)} aria-label="Page being edited">
              <option value="home">Home page</option>
              {pages.map((p) => <option key={p.slug} value={"page:" + p.slug}>{p.title} (/p/{p.slug})</option>)}
            </select>
          </div>
          <div className="bd-c">
            <div className="seg dev">
              {(["desktop", "tablet", "mobile"] as Device[]).map((d) => <button key={d} type="button" className={device === d ? "on" : ""} onClick={() => setDevice(d)}>{d[0].toUpperCase() + d.slice(1)}</button>)}
            </div>
            <button type="button" className="ic" onClick={undo} disabled={!hist.current.past.length} title="Undo (Ctrl or ⌘ Z)">↶</button>
            <button type="button" className="ic" onClick={redo} disabled={!hist.current.future.length} title="Redo">↷</button>
          </div>
          <div className="bd-r">
            <span className={"bd-status " + status}>{statusText}</span>
            {unpublished && live !== null && <span className="bd-badge">Unpublished changes</span>}
            {live === null && <span className="bd-badge">Not published yet</span>}
            <a className="bd-btn" href={home ? "/" : `/p/${key.slice(5)}`} target="_blank" rel="noreferrer">View live ↗</a>
            {live !== null && unpublished && (confirmDiscard
              ? <button type="button" className="bd-btn danger" onClick={() => { setConfirmDiscard(false); discard(); }}>Throw away edits?</button>
              : <button type="button" className="bd-btn" onClick={() => setConfirmDiscard(true)} onBlur={() => setConfirmDiscard(false)}>Discard edits</button>)}
            <button type="button" className="bd-btn" onClick={() => save(false)} disabled={!dirty || status === "saving"}>Save draft</button>
            <button type="button" className="bd-btn primary" onClick={() => save(true)} disabled={status === "saving" || (!unpublished && !dirty)}>{unpublished || dirty ? "Publish" : "Published"}</button>
          </div>
        </header>
        {err && err !== "missing-table" && <div className="bd-err" role="alert">{err} <button type="button" onClick={() => setErr("")}>Dismiss</button></div>}

        <div className="bd-body" data-left={leftOpen} data-right={rightOpen}>
          {leftOpen && (
            <aside className="bd-left">
              <nav className="tabs">
                {([["layout", "Layout"], ...(home ? [["story", "Story"], ["site", "Site"]] : []), ["pages", "Pages"]] as [Tab, string][]).map(([t, l]) => (
                  <button key={t} type="button" className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{l}</button>
                ))}
              </nav>
              {tab === "layout" && (
                <div className="panel-body">
                  {!home && (<div className="mini-card"><TextF label="Page title" path="title" /><AreaF label="Description for Google" path="description" rows={2} /></div>)}
                  {home && (
                    <button type="button" className={"layer story" + (sel.id === "story" ? " on" : "")} onClick={() => select({ id: "story", el: null })}>
                      <span className="kind k-story">▶</span><span className="ly-t">Animated story<small>Opening, problem, subjects, you, pricing, contact</small></span>
                    </button>
                  )}
                  <div className="layers">
                    {blocks.map((b, i) => (
                      <div key={b.id} className={"layer" + (sel.id === b.id ? " on" : "") + (dragOver === i && dragFrom !== null && dragFrom !== i ? " over" : "")}
                        draggable onDragStart={() => setDragFrom(i)} onDragEnd={() => { setDragFrom(null); setDragOver(null); }}
                        onDragOver={(e) => { e.preventDefault(); setDragOver(i); }} onDrop={(e) => { e.preventDefault(); if (dragFrom !== null) moveBlock(dragFrom, i); setDragFrom(null); setDragOver(null); }}>
                        <span className="grip" title="Drag to reorder">⋮⋮</span>
                        <button type="button" className="ly-t" onClick={() => select({ id: b.id, el: null }, true)}>
                          <span className={"kind k-" + b.type}>{TYPE_INFO[b.type].label[0]}</span>
                          <span>{titleOf(b)}<small>{TYPE_INFO[b.type].label}{b.style.anchor ? ` · #${b.style.anchor}` : ""}{b.style.hide !== "none" ? " · hidden on some screens" : ""}</small></span>
                        </button>
                        <span className="ly-a">
                          <button type="button" title="Move up" disabled={i === 0} onClick={() => moveBlock(i, i - 1)}>↑</button>
                          <button type="button" title="Move down" disabled={i === blocks.length - 1} onClick={() => moveBlock(i, i + 1)}>↓</button>
                          <button type="button" title="Duplicate" onClick={() => dupBlock(i)}>⧉</button>
                          <button type="button" title="Delete" onClick={() => delBlock(i)}>×</button>
                        </span>
                      </div>
                    ))}
                    {blocks.length === 0 && <p className="tip">This page is empty. Add your first block.</p>}
                  </div>
                  <div className="add">
                    <button type="button" className="primary wide" onClick={() => setPaletteOpen((o) => !o)}>+ Add block</button>
                    {paletteOpen && (
                      <div className="palette">
                        {BLOCK_TYPES.map((t) => (
                          <button key={t} type="button" onClick={() => addBlock(t)}><span className={"kind k-" + t}>{TYPE_INFO[t].label[0]}</span><b>{TYPE_INFO[t].label}</b><small>{TYPE_INFO[t].hint}</small></button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
              {tab === "story" && home && <StoryPanel go={(n) => go(n)} openGroups={openGroups} setOpenGroups={setOpenGroups} />}
              {tab === "site" && home && <SitePanel />}
              {tab === "pages" && <PagesPanel pages={pages} current={key} onOpen={(k) => { openKey(k); setTab("layout"); }} onCreate={createPage} onDelete={deletePage} />}
            </aside>
          )}

          <main className="bd-stage" ref={stage}>
            <button type="button" className="edge l" onClick={() => setLeftOpen(!leftOpen)} title={leftOpen ? "Hide left panel" : "Show left panel"}>{leftOpen ? "‹" : "›"}</button>
            <button type="button" className="edge r" onClick={() => setRightOpen(!rightOpen)} title={rightOpen ? "Hide right panel" : "Show right panel"}>{rightOpen ? "›" : "‹"}</button>
            {home && (
              <div className="scenes" role="group" aria-label="Jump the preview to a part of the story">
                {SCENES.map((s, i) => <button key={s} type="button" className={scene === i ? "on" : ""} onClick={() => go(i)} title={s}>{i + 1}</button>)}
              </div>
            )}
            <div className="device" style={{ width: W * scale, height: box.h - 32 }}>
              {loading && <div className="load">Loading…</div>}
              <iframe key={key} ref={frame} title="Preview of the page" src={src} style={{ width: W, height: frameH, transform: `scale(${scale})`, transformOrigin: "0 0" }} />
            </div>
            <div className="hint">{Math.round(scale * 100)}% · Click to select · Double-click text to type · Drag, resize and rotate on a canvas</div>
          </main>

          {rightOpen && (
            <aside className="bd-right">
              {selB && eIdx >= 0 ? (
                <ElInspector idx={bIdx} ei={eIdx} e={(selB.p.els as CEl[])[eIdx]} onBack={() => setSel({ id: selB.id, el: null })} onDuplicate={() => dupEl(bIdx, eIdx)} onDelete={() => delEl(bIdx, eIdx)} />
              ) : selB ? (
                <BlockInspector key={selB.id} idx={bIdx} b={selB} onDuplicate={() => dupBlock(bIdx)} onDelete={() => delBlock(bIdx)} />
              ) : sel.id === "story" ? (
                <div className="insp">
                  <div className="insp-h"><b>Animated story</b></div>
                  <p className="tip">The scrolling story at the top of the home page. Click any text in it to change the words, or open the Story tab for everything. Colours and the menu are in the Site tab.</p>
                  <button type="button" className="primary wide" onClick={() => { setTab("story"); setLeftOpen(true); }}>Open the Story tab</button>
                  <div className="fd"><span className="fd-l">Jump the preview to</span>
                    <div className="chips">{SCENES.map((s, i) => <button key={s} type="button" className={scene === i ? "on" : ""} onClick={() => go(i)}>{s}</button>)}</div>
                  </div>
                </div>
              ) : (
                <div className="insp">
                  <div className="insp-h"><b>{home ? "Home page" : "Page"}</b></div>
                  <p className="tip">Click a block in the preview, or a row in Layout, to edit it. Add new blocks with “+ Add block”.</p>
                  <ul className="tips">
                    <li>Double-click any heading or paragraph to type straight onto the page.</li>
                    <li>A <b>Free canvas</b> block lets you place text, images, shapes and buttons anywhere. Drag them, pull the handles to resize, use the round handle to rotate.</li>
                    <li>Arrow keys nudge a selected canvas item. Hold Shift for bigger steps. Alt turns snapping off.</li>
                    <li>Changes save as a draft automatically. Nothing is public until you press <b>Publish</b>.</li>
                  </ul>
                </div>
              )}
            </aside>
          )}
        </div>
      </div>
    </BuilderCtx.Provider>
  );
}


