"use client";

import { useEffect, useRef } from "react";
import { TYPE_INFO, type Block, type BlockType, type CEl } from "@/lib/cms";

// Runs only inside the builder's preview frame. It lets you click blocks to select them, drag, resize and
// rotate things on a free canvas, double-click text to type on the page, and it hands every change to the
// builder, which owns the document.

type Sel = { id: string | null; el: string | null };
const GRID_THRESHOLD = 6;

const OVERLAY_CSS = `
#cms-ov{position:fixed;inset:0;pointer-events:none;z-index:2147483000;font:600 11px/1 Inter,system-ui,sans-serif}
#cms-ov .hov{position:fixed;border:1px dashed rgba(255,255,255,.55);display:none;border-radius:2px}
#cms-ov .sel{position:fixed;border:2px solid #6d8bff;display:none;border-radius:2px;box-shadow:0 0 0 1px rgba(0,0,0,.25)}
#cms-ov .lab{position:absolute;left:-2px;top:-22px;background:#6d8bff;color:#fff;padding:5px 8px;border-radius:5px 5px 0 0;white-space:nowrap}
#cms-ov .elb{position:fixed;border:1.5px solid #ffd84d;display:none;transform-origin:50% 50%}
#cms-ov .elb.locked{border-style:dashed}
#cms-ov .h{position:absolute;width:11px;height:11px;background:#fff;border:1.5px solid #ffd84d;border-radius:2px;pointer-events:auto;margin:-6px 0 0 -6px}
#cms-ov .elb.locked .h,#cms-ov .elb.locked .rot{display:none}
#cms-ov .rot{position:absolute;left:50%;top:-30px;width:13px;height:13px;margin-left:-7px;background:#ffd84d;border-radius:50%;pointer-events:auto;cursor:grab}
#cms-ov .rot:before{content:"";position:absolute;left:6px;top:13px;width:1.5px;height:17px;background:#ffd84d}
#cms-ov .g{position:fixed;background:#ff4fa3;display:none}
[data-edit]{cursor:text}
[data-el]{cursor:move}
.cv-el[data-el]{user-select:none;-webkit-user-select:none}
[contenteditable]{outline:2px solid #ffd84d!important;outline-offset:2px;user-select:text!important;-webkit-user-select:text!important;cursor:text!important}
.story-wrap [data-f]{cursor:pointer}
.story-wrap [data-f]:hover{outline:1.5px dashed rgba(255,216,77,.85);outline-offset:4px}
`;

const get = (o: unknown, path: string): unknown => path.split(".").reduce<unknown>((a, k) => (a == null ? a : (a as Record<string, unknown>)[k]), o);
const pctv = (v: number) => `${(v * 100).toFixed(4)}%`;

export default function PreviewBridge({ blocks, onDoc }: { blocks: Block[]; onDoc: (doc: unknown) => void }) {
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const onDocRef = useRef(onDoc);
  onDocRef.current = onDoc;

  useEffect(() => {
    const post = (m: Record<string, unknown>) => window.parent.postMessage(m, location.origin);
    const style = document.createElement("style");
    style.textContent = OVERLAY_CSS;
    document.head.appendChild(style);

    const ov = document.createElement("div");
    ov.id = "cms-ov";
    ov.innerHTML = `<div class="hov"></div><div class="sel"><span class="lab"></span></div><div class="elb"><i class="rot"></i>${["nw", "n", "ne", "e", "se", "s", "sw", "w"].map((h) => `<i class="h" data-h="${h}"></i>`).join("")}</div>`;
    document.body.appendChild(ov);
    const hovBox = ov.querySelector<HTMLElement>(".hov")!, selBox = ov.querySelector<HTMLElement>(".sel")!, selLab = ov.querySelector<HTMLElement>(".lab")!;
    const elBox = ov.querySelector<HTMLElement>(".elb")!, rotH = ov.querySelector<HTMLElement>(".rot")!;
    const guides: HTMLElement[] = [];

    const S = { sel: { id: null, el: null } as Sel, hover: null as HTMLElement | null, editing: false };
    const live: Record<string, Partial<CEl>> = {}; // values while dragging
    let op: null | {
      kind: "move" | "resize" | "rotate"; blockId: string; elId: string; start: CEl; px: number; py: number; scale: number; H: number;
      handle?: string; cx?: number; cy?: number; a0?: number; node: HTMLElement; cv: HTMLElement; others: CEl[]; lastPost: number;
    } = null;

    const findEl = (blockId: string, elId: string) => {
      const b = blocksRef.current.find((x) => x.id === blockId);
      const e = (b?.p.els as CEl[] | undefined)?.find((x) => x.id === elId);
      return e ? { b: b!, e } : null;
    };
    const blockNode = (id: string) => document.querySelector<HTMLElement>(`[data-block="${CSS.escape(id)}"]`);
    const elNode = (id: string) => document.querySelector<HTMLElement>(`[data-el="${CSS.escape(id)}"]`);

    const guide = (i: number, vertical: boolean, px: number, a: number, b: number) => {
      let g = guides[i];
      if (!g) { g = document.createElement("div"); g.className = "g"; ov.appendChild(g); guides[i] = g; }
      g.style.display = "block";
      if (vertical) Object.assign(g.style, { left: px + "px", top: a + "px", width: "1px", height: b - a + "px" });
      else Object.assign(g.style, { top: px + "px", left: a + "px", height: "1px", width: b - a + "px" });
    };
    const hideGuides = (from = 0) => guides.forEach((g, i) => { if (i >= from && g) g.style.display = "none"; });

    // ---- draw the selection each frame
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const { id, el } = S.sel;
      // block outline
      const bn = id && id !== "story" ? blockNode(id) : null;
      if (bn) {
        const r = bn.getBoundingClientRect();
        Object.assign(selBox.style, { display: "block", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", borderColor: el ? "rgba(109,139,255,.45)" : "#6d8bff" });
        const type = ([...bn.classList].find((c) => /^bk-[a-z]+$/.test(c)) ?? "bk-text").slice(3) as BlockType;
        selLab.textContent = TYPE_INFO[type]?.label ?? type;
        selLab.style.display = el ? "none" : "block";
      } else selBox.style.display = "none";
      // hover outline
      if (S.hover && S.hover !== bn && !op && !S.editing) {
        const r = S.hover.getBoundingClientRect();
        Object.assign(hovBox.style, { display: "block", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
      } else hovBox.style.display = "none";
      // canvas element box
      const node = id && el ? elNode(el) : null;
      const cv = node?.closest<HTMLElement>(".cv") ?? null;
      const found = id && el ? findEl(id, el) : null;
      if (node && cv && found) {
        const stacked = getComputedStyle(cv).display === "flex";
        const e = { ...found.e, ...(live[el!] ?? {}) };
        if (stacked) {
          const r = node.getBoundingClientRect();
          Object.assign(elBox.style, { display: "block", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", transform: "none" });
          elBox.classList.add("locked");
        } else {
          const cr = cv.getBoundingClientRect(), sc = cr.width / 1200;
          Object.assign(elBox.style, { display: "block", left: cr.left + e.x * sc + "px", top: cr.top + e.y * sc + "px", width: e.w * sc + "px", height: e.h * sc + "px", transform: `rotate(${e.rot}deg)` });
          elBox.classList.toggle("locked", !!e.locked);
        }
        const hs: Record<string, [number, number]> = { nw: [0, 0], n: [50, 0], ne: [100, 0], e: [100, 50], se: [100, 100], s: [50, 100], sw: [0, 100], w: [0, 50] };
        elBox.querySelectorAll<HTMLElement>(".h").forEach((h) => { const [x, y] = hs[h.dataset.h!]; h.style.left = x + "%"; h.style.top = y + "%"; h.style.cursor = h.dataset.h + "-resize"; });
      } else { elBox.style.display = "none"; }
    };
    raf = requestAnimationFrame(draw);

    // ---- moving, resizing, rotating
    const snapAxis = (edges: number[], targets: number[], thr: number): { d: number; at: number } | null => {
      let best: { d: number; at: number } | null = null;
      for (const e of edges) for (const t of targets) { const d = t - e; if (Math.abs(d) <= thr && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, at: t }; }
      return best;
    };
    const applyOp = (ev: PointerEvent) => {
      if (!op) return;
      const o = op, s = o.start;
      const dx = (ev.clientX - o.px) / o.scale, dy = (ev.clientY - o.py) / o.scale;
      let { x, y, w, h, rot } = s;
      hideGuides();
      if (o.kind === "move") {
        x = s.x + dx; y = s.y + dy;
        if (!ev.altKey) {
          const thr = GRID_THRESHOLD / o.scale;
          const tx = [0, 600, 1200], ty = [0, o.H / 2, o.H];
          for (const q of o.others) { tx.push(q.x, q.x + q.w / 2, q.x + q.w); ty.push(q.y, q.y + q.h / 2, q.y + q.h); }
          const sx = snapAxis([x, x + w / 2, x + w], tx, thr), sy = snapAxis([y, y + h / 2, y + h], ty, thr);
          const cr = o.cv.getBoundingClientRect();
          if (sx) { x += sx.d; guide(0, true, cr.left + sx.at * o.scale, cr.top, cr.bottom); }
          if (sy) { y += sy.d; guide(1, false, cr.top + sy.at * o.scale, cr.left, cr.right); }
        }
      } else if (o.kind === "resize") {
        const hd = o.handle!, hx = hd.includes("e") ? 1 : hd.includes("w") ? -1 : 0, hy = hd.includes("s") ? 1 : hd.includes("n") ? -1 : 0;
        const th = (s.rot * Math.PI) / 180, c = Math.cos(th), sn = Math.sin(th);
        const lx = dx * c + dy * sn, ly = -dx * sn + dy * c; // pointer movement in the element's own axes
        let nw = Math.max(8, s.w + hx * lx), nh = Math.max(8, s.h + hy * ly);
        if (ev.shiftKey && hx && hy) { const k = Math.max(nw / s.w, nh / s.h); nw = s.w * k; nh = s.h * k; }
        const shx = hx ? (hx * (nw - s.w)) / 2 : 0, shy = hy ? (hy * (nh - s.h)) / 2 : 0;
        const cx = s.x + s.w / 2 + shx * c - shy * sn, cy = s.y + s.h / 2 + shx * sn + shy * c;
        w = nw; h = nh; x = cx - w / 2; y = cy - h / 2;
      } else {
        let a = (Math.atan2(ev.clientY - o.cy!, ev.clientX - o.cx!) * 180) / Math.PI + 90;
        a = ((a % 360) + 540) % 360 - 180;
        if (ev.shiftKey || Math.abs(a - Math.round(a / 15) * 15) < 3) a = Math.round(a / 15) * 15;
        rot = a;
      }
      const r1 = (v: number) => Math.round(v * 10) / 10;
      const next = { x: r1(x), y: r1(y), w: r1(w), h: r1(h), rot: r1(rot) };
      live[o.elId] = next;
      // move the real element right now so dragging feels instant
      o.node.style.left = pctv(next.x / 1200); o.node.style.top = pctv(next.y / o.H);
      o.node.style.width = pctv(next.w / 1200); o.node.style.height = pctv(next.h / o.H);
      o.node.style.transform = next.rot ? `rotate(${next.rot}deg)` : "";
      const now = performance.now();
      if (now - o.lastPost > 60) { o.lastPost = now; post({ t: "patchEl", id: o.blockId, el: o.elId, patch: next, final: false }); }
    };
    const endOp = () => {
      if (!op) return;
      const o = op; op = null; hideGuides();
      const next = live[o.elId];
      if (next) post({ t: "patchEl", id: o.blockId, el: o.elId, patch: next, final: true });
      setTimeout(() => { delete live[o.elId]; }, 400);
    };
    const begin = (kind: "move" | "resize" | "rotate", ev: PointerEvent, handle?: string) => {
      const { id, el } = S.sel; if (!id || !el) return;
      const f = findEl(id, el), node = elNode(el), cv = node?.closest<HTMLElement>(".cv");
      if (!f || !node || !cv || f.e.locked) return;
      const cr = cv.getBoundingClientRect(), scale = cr.width / 1200, H = Number(cv.dataset.cvH) || 600;
      const st = { ...f.e, ...(live[el] ?? {}) };
      op = { kind, blockId: id, elId: el, start: st, px: ev.clientX, py: ev.clientY, scale, H, handle, node, cv, lastPost: 0,
        others: (f.b.p.els as CEl[]).filter((q) => q.id !== el && !q.hidden),
        cx: cr.left + (st.x + st.w / 2) * scale, cy: cr.top + (st.y + st.h / 2) * scale };
      ev.preventDefault(); ev.stopPropagation();
    };
    elBox.addEventListener("pointerdown", (ev) => {
      const t = ev.target as HTMLElement;
      if (t.classList.contains("rot")) begin("rotate", ev);
      else if (t.dataset.h) begin("resize", ev, t.dataset.h);
    });
    window.addEventListener("pointermove", (ev) => { if (op) applyOp(ev); }, true);
    window.addEventListener("pointerup", endOp, true);
    window.addEventListener("pointercancel", endOp, true);

    // ---- inline typing on the page
    const startEdit = (target: HTMLElement) => {
      const blockEl = target.closest<HTMLElement>("[data-block]");
      if (!blockEl || S.editing) return;
      const path = target.dataset.edit!;
      const bId = blockEl.dataset.block!;
      const elNodeEl = target.closest<HTMLElement>("[data-el]");
      const b = blocksRef.current.find((x) => x.id === bId);
      if (!b) return;
      let raw = "";
      if (elNodeEl) raw = String(findEl(bId, elNodeEl.dataset.el!)?.e.text ?? "");
      else raw = String(get(b.p, path) ?? "");
      const saved = Array.from(target.childNodes);
      target.replaceChildren(document.createTextNode(raw));
      target.setAttribute("contenteditable", "plaintext-only");
      if (target.contentEditable !== "plaintext-only") target.setAttribute("contenteditable", "true");
      S.editing = true;
      target.focus();
      const range = document.createRange(); range.selectNodeContents(target);
      const sel = window.getSelection(); sel?.removeAllRanges(); sel?.addRange(range);
      let done = false;
      const finish = (commit: boolean) => {
        if (done) return; done = true;
        const value = (target.innerText ?? "").replace(/\n$/, "");
        target.removeAttribute("contenteditable");
        target.replaceChildren(...saved);
        S.editing = false;
        target.removeEventListener("blur", onBlur); target.removeEventListener("keydown", onKey);
        if (commit && value !== raw) post({ t: "patch", id: bId, el: elNodeEl?.dataset.el ?? null, path: elNodeEl ? "text" : path, value });
      };
      const onBlur = () => finish(true);
      const onKey = (e: KeyboardEvent) => {
        e.stopPropagation();
        if (e.key === "Escape") { e.preventDefault(); finish(false); }
        else if (e.key === "Enter" && !e.shiftKey && !/(^|\.)(text)$/.test(path) && !/^items\.\d+\.text$/.test(path)) { e.preventDefault(); finish(true); }
      };
      target.addEventListener("blur", onBlur); target.addEventListener("keydown", onKey);
    };

    // ---- pointer, click and keys on the page
    const onDown = (ev: PointerEvent) => {
      if (ev.button !== 0 || S.editing) return;
      const t = ev.target as HTMLElement;
      if (ov.contains(t)) return;
      const elN = t.closest<HTMLElement>("[data-el]");
      const blockN = t.closest<HTMLElement>("[data-block]");
      if (elN && blockN) {
        S.sel = { id: blockN.dataset.block!, el: elN.dataset.el! };
        post({ t: "select", id: S.sel.id, el: S.sel.el });
        begin("move", ev);
      } else if (blockN) {
        S.sel = { id: blockN.dataset.block!, el: null };
        post({ t: "select", id: S.sel.id, el: null });
      } else if (t.closest(".story-wrap")) {
        S.sel = { id: "story", el: null };
        post({ t: "select", id: "story", el: null });
      } else {
        S.sel = { id: null, el: null };
        post({ t: "select", id: null, el: null });
      }
    };
    const onClick = (ev: MouseEvent) => {
      const t = ev.target as HTMLElement;
      if (S.editing || ov.contains(t)) return;
      const f = t.closest<HTMLElement>("[data-f]");
      if (f && t.closest(".story-wrap, .classic")) post({ t: "focus", f: f.dataset.f });
      if (t.closest("a, button[type=submit]")) { ev.preventDefault(); ev.stopPropagation(); }
    };
    const onDbl = (ev: MouseEvent) => {
      const t = (ev.target as HTMLElement).closest<HTMLElement>("[data-edit]");
      if (t) { ev.preventDefault(); startEdit(t); }
    };
    const onMove = (ev: PointerEvent) => {
      if (op) return;
      const t = ev.target as HTMLElement;
      S.hover = ov.contains(t) ? S.hover : t.closest<HTMLElement>("[data-block]");
    };
    const onLeave = () => { S.hover = null; };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (S.editing) return;
      const k = ev.key, meta = ev.metaKey || ev.ctrlKey;
      const arrow = k.startsWith("Arrow"), del = k === "Delete" || k === "Backspace";
      const wanted = (arrow || del || k === "Escape") && S.sel.id && S.sel.id !== "story" ? true : meta && ["z", "y", "d", "s"].includes(k.toLowerCase());
      if (!wanted) return;
      ev.preventDefault();
      post({ t: "key", key: k, meta, shift: ev.shiftKey, alt: ev.altKey });
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("dblclick", onDbl, true);
    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("keydown", onKeyDown, true);

    // ---- messages from the builder
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== location.origin || !e.data) return;
      const m = e.data;
      if (m.t === "doc") { if (!op && !S.editing) onDocRef.current(m.doc); }
      else if (m.t === "select") {
        S.sel = { id: m.id ?? null, el: m.el ?? null };
        if (m.scroll && m.id && m.id !== "story") blockNode(m.id)?.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (m.t === "go") (window as unknown as { __storyGo?: (s: number, f?: number) => void }).__storyGo?.(m.scene, m.f);
      else if (m.t === "scrollTo") { const n = blockNode(m.id); if (n) n.scrollIntoView({ behavior: "smooth", block: "start" }); }
    };
    window.addEventListener("message", onMsg);
    post({ t: "ready" });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("message", onMsg);
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("dblclick", onDbl, true);
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      ov.remove(); style.remove();
    };
  }, []);
  return null;
}
