"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { fmtNum, hexToRgb, SCENE_ANCHOR, type SiteContent } from "@/lib/cms";

// The home page as one scroll-driven scene. A fixed stage, a very tall scroll track, and a single timeline T
// (scene number + progress through that scene) that drives the canvas, the captions and the 3D drums.

const LENS = [1, 0.9, 0.9, 1, 1.1, 3.2, 4, 1, 1.15]; // scroll length of each scene, in stage heights
const NSC = LENS.length;
const SUM = LENS.reduce((a, b) => a + b, 0);
const STARTS = LENS.map((_, i) => LENS.slice(0, i).reduce((a, b) => a + b, 0));
const SCENE_NAMES = ["Start", "The problem", "Find it", "Rebuild", "Subjects", "Your tutor", "How you start", "Pricing", "Contact"];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sm = (x: number, a: number, b: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const STEP_LABELS = ["f(x)", "f′(x)", "f′(x) = 0", "x = ±√2", "turning points"];

function Words({ text, base = 0 }: { text: string; base?: number }) {
  const toks = text.split(" ");
  return (
    <>
      {toks.map((w, k) => {
        const m = w.match(/^\{(\w+)\|(.+)\}(\W*)$/);
        if (!m) return (
          <span key={k}><span className="w" style={{ ["--i" as string]: k + base }}>{w}</span>{" "}</span>
        );
        const [, type, word, tail] = m;
        const inner =
          type === "scatter"
            ? [...word].map((ch, j) => (
                <span className="c" key={j} style={{ ["--dx" as string]: `${(rnd(j + 1) - 0.5) * 1.6}em`, ["--dy" as string]: `${(rnd(j + 9) - 0.5) * 1.2}em`, ["--r" as string]: `${(rnd(j + 4) - 0.5) * 80}deg` }}>{ch}</span>
              ))
            : word;
        return (
          <span key={k}><span className={`w k k-${type}`} style={{ ["--i" as string]: k + base }}>{inner}{tail}</span>{" "}</span>
        );
      })}
    </>
  );
}

type Props = { c: SiteContent; ib: number | null; atar: number | null; email?: string; phone?: string; allowEmbed?: boolean };

// "It is 11:02 am here in Melbourne." A small, human detail that is quietly live.
function MelbourneTime() {
  const [t, setT] = useState("");
  useEffect(() => {
    const tick = () => setT(new Date().toLocaleTimeString("en-AU", { timeZone: "Australia/Melbourne", hour: "numeric", minute: "2-digit" }).replace(/\s/g, " "));
    tick();
    const id = window.setInterval(tick, 20000);
    return () => window.clearInterval(id);
  }, []);
  if (!t) return null;
  return <div className="hero-time"><i aria-hidden="true" />It is {t} here in Melbourne. Say hi.</div>;
}

export default function StoryHome({ c, ib, atar, email, phone, allowEmbed = false }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const s0 = useRef<HTMLDivElement>(null);
  const capEl = useRef<HTMLDivElement>(null);
  const portrait = useRef<HTMLDivElement>(null);
  const drumA = useRef<HTMLDivElement>(null);
  const drumB = useRef<HTMLDivElement>(null);
  const itemsA = useRef<(HTMLDivElement | null)[]>([]);
  const itemsB = useRef<(HTMLDivElement | null)[]>([]);
  const prices = useRef<HTMLDivElement>(null);
  const priceNums = useRef<(HTMLSpanElement | null)[]>([]);
  const outro = useRef<HTMLDivElement>(null);
  const outroBits = useRef<(HTMLElement | null)[]>([]);
  const say = useRef<HTMLDivElement>(null);
  const dotsNav = useRef<HTMLDivElement>(null);
  const clockEl = useRef<HTMLSpanElement>(null);
  const [scene, setScene] = useState(0);
  const [hover, setHover] = useState(-1);
  const [copied, setCopied] = useState(false);

  const subjects = c.subjects.slice(0, 8);
  const NN = Math.max(1, subjects.length);
  const CAPS: Record<number, { t: string; s: string; left: boolean }> = { 1: c.caps[0], 2: c.caps[1], 3: c.caps[2], 4: c.caps[3] };

  const stagesA = [
    { id: "tutor", big: "Tutor", small: "", title: c.tutor.heading, text: c.tutor.bio, chips: [] as string[] },
    { id: "ib", big: fmtNum(ib), small: c.labels.ib, title: "", text: c.tutor.school, chips: c.tutor.chips },
    { id: "atar", big: fmtNum(atar), small: c.labels.atar, title: "", text: "", chips: [] as string[] },
  ];
  const stagesB = c.steps.slice(0, 6).map((s, i) => ({ big: String(i + 1), small: "", title: s.title, text: s.text }));
  const nA = stagesA.length;
  const nB = Math.max(1, stagesB.length);
  // The animation loop reads the latest content from here, so edits show up without restarting it.
  const live = useRef({ c, subjects, nA, nB, CAPS });
  live.current = { c, subjects, nA, nB, CAPS };

  useEffect(() => {
    const root = document.documentElement;
    // make sure the canvas can use Bricolage Grotesque
    document.fonts?.load('600 20px "Bricolage Grotesque"').catch(() => {});
    document.fonts?.load('500 20px "Bricolage Grotesque"').catch(() => {});
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || (window.self !== window.top && !allowEmbed) || !live.current.c.storyOn) {
      root.classList.add("no-story");
      return;
    }
    root.classList.remove("no-story");
    root.classList.add("story-on");

    const canvas = cv.current!;
    const ctx = canvas.getContext("2d")!;
    const stg = stage.current!;
    let W = 0, H = 0, dpr = 1, SH = 0;
    const resize = () => {
      const r = stg.getBoundingClientRect();
      W = r.width; H = r.height; SH = H;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px"; canvas.style.height = H + "px";
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stg);

    // Particles
    const dots = Array.from({ length: 150 }, (_, i) => ({ x: rnd(i * 3 + 1), y: rnd(i * 3 + 2), z: 0.2 + 0.8 * rnd(i * 3 + 3), ph: rnd(i) * 6.28 }));
    const ticks = Array.from({ length: 45 }, (_, k) => ({ sx: 0.06 + 0.88 * rnd(k * 5 + 1), sy: 0.08 + 0.84 * rnd(k * 5 + 2) }));
    const STEP_TICK = 22;

    const mouse = { x: -999, y: -999, nx: 0.5, ny: 0.5, mouse: false };
    let holding = false, hold = 0, spin = 0;
    const onMove = (e: PointerEvent) => {
      const r = stg.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
      mouse.nx = mouse.x / Math.max(1, r.width); mouse.ny = mouse.y / Math.max(1, r.height);
      mouse.mouse = e.pointerType === "mouse";
    };
    // On phones and short screens the circle would sit under the text, so it is not drawn at all.
    const showDial = () => W > 900 && H >= 560;
    const dial = () => (W > 900 ? { cx: W * 0.72, cy: H * 0.5, R: Math.min(H * 0.36, W * 0.2) } : { cx: W / 2, cy: H * 0.17, R: Math.min(W * 0.2, H * 0.1) });
    const onDown = (e: PointerEvent) => {
      const r = stg.getBoundingClientRect(); const d = dial();
      if (Math.hypot(e.clientX - r.left - d.cx, e.clientY - r.top - d.cy) < d.R * 1.15 && curT < 1.1 && showDial()) holding = true;
    };
    const onUp = () => { holding = false; };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    // Node geometry
    const stuckIdx = Math.min(2, NN - 1);
    const linePos = (k: number) => ({ x: lerp(W * (W <= 700 ? 0.09 : 0.14), W * (W <= 700 ? 0.91 : 0.86), NN === 1 ? 0.5 : k / (NN - 1)), y: H * 0.3 });
    const web = () => (W > 900 ? { cx: W / 2, cy: H * 0.31, R: Math.min(W * 0.22, H * 0.19) } : { cx: W / 2, cy: H * 0.3, R: Math.min(W * 0.28, H * 0.17) });
    const pentPos = (k: number) => {
      const w = web(); const a = (-90 + (k * 360) / NN) * (Math.PI / 180);
      return { x: w.cx + Math.cos(a) * w.R, y: w.cy + Math.sin(a) * w.R };
    };
    const portraitPos = () => (W > 900 ? { x: W * 0.26, y: H * 0.5 } : { x: W / 2, y: H * 0.24 });
    const edges: [number, number][] = [];
    for (let k = 0; k < NN - 1; k++) edges.push([k, k + 1]);
    for (let a = 0; a < NN; a++) for (let b = a + 2; b < NN; b++) edges.push([a, b]);
    if (NN > 2) edges.push([NN - 1, 0]);

    // State
    let curT = 0, ps = 0, lastScene = -1, hov = -1;
    const navKey = { col: "", mode: "", tone: "" };
    const nodeScreen: { x: number; y: number }[] = Array.from({ length: NN }, () => ({ x: 0, y: 0 }));
    const sayPos = { x: 0, y: 0 };

    const sceneAt = (p: number) => {
      const y = p * SUM;
      let i = 0;
      while (i < NSC - 1 && y >= STARTS[i + 1]) i++;
      return { i, f: clamp((y - STARTS[i]) / LENS[i]) };
    };
    const scrollYFor = (i: number, f: number) => {
      const r = wrap.current!.getBoundingClientRect();
      // exact inverse of sceneAt(): same range the scroll progress is measured over, so it is right on phones too
      const range = Math.max(1, r.height - SH);
      return window.scrollY + r.top + (((STARTS[i] + LENS[i] * f) / SUM) * range);
    };

    const th = () => live.current.c.theme;
    const colFlip = (a: number[], b: number[], t: number) => `rgb(${lerp(a[0], b[0], t) | 0},${lerp(a[1], b[1], t) | 0},${lerp(a[2], b[2], t) | 0})`;

    const drum = (host: HTMLElement | null, items: (HTMLElement | null)[], n: number, f: number, vis: number) => {
      if (!host) return;
      host.style.opacity = String(vis);
      host.style.visibility = vis < 0.01 ? "hidden" : "visible";
      const raw = clamp((f - 0.12) / 0.76) * (n - 1);
      const fl = Math.floor(raw), fr = raw - fl;
      const e = fr < 0.5 ? 4 * fr * fr * fr : 1 - Math.pow(-2 * fr + 2, 3) / 2; // holds near integers
      const u = n === 1 ? 0 : clamp(fl + sm(e, 0.12, 0.88), 0, n - 1);
      const R = Math.min(H * 0.55, 460);
      items.forEach((el, k) => {
        if (!el) return;
        const rel = k - u, a = Math.abs(rel);
        const o = clamp(1 - a * 1.15);
        el.style.opacity = String(o);
        el.style.filter = a < 0.02 ? "none" : `blur(${Math.min(a * 9, 14).toFixed(1)}px)`;
        el.style.transform = `translateZ(${-R}px) rotateX(${(-rel * 34).toFixed(2)}deg) translateZ(${R}px)`;
        el.style.pointerEvents = a < 0.4 ? "auto" : "none";
      });
    };

    // Add ?debug=1 to the address to see the scene and position while you scroll. Click the box to copy it.
    let dbg: HTMLDivElement | null = null;
    if (/[?&]debug=1/.test(location.search) && window.self === window.top) {
      dbg = document.createElement("div");
      dbg.style.cssText = "position:fixed;left:12px;bottom:12px;z-index:99999;padding:8px 12px;border-radius:8px;background:#000;color:#7CFFB2;font:600 13px ui-monospace,monospace;cursor:pointer";
      dbg.title = "Click to copy";
      dbg.onclick = () => { const m = /go\(.*\)/.exec(dbg!.textContent || ""); if (m) navigator.clipboard?.writeText(m[0]).catch(() => {}); };
      document.body.appendChild(dbg);
    }
    let raf = 0;
    let priceT0: number | null = null;
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const wr = wrap.current; if (!wr) return;
      const r = wr.getBoundingClientRect();
      const range = Math.max(1, r.height - SH);
      const target = clamp(-r.top / range);
      ps += (target - ps) * 0.22; if (Math.abs(target - ps) < 0.00005) ps = target;
      const { i, f } = sceneAt(ps);
      const T = i + f; curT = T;
      if (dbg) dbg.textContent = `scene ${i}, position ${f.toFixed(2)}  ->  go(${i}, ${f.toFixed(2)})`;
      if (i !== lastScene) {
        lastScene = i; setScene(i);
        (window as unknown as { __storyScene?: number }).__storyScene = i;
        window.dispatchEvent(new CustomEvent("story:scene", { detail: i }));
        window.parent !== window && window.parent.postMessage({ t: "scene", i }, location.origin);
      }
      hold += ((holding ? 1 : 0) - hold) * 0.09;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const blue = sm(T, 4.7, 5.3);
      const TH = th(), BG = hexToRgb(TH.bg, [5, 11, 26]), BL = hexToRgb(TH.blue, [23, 56, 201]), AC = hexToRgb(TH.accent, [255, 216, 77]), ACH = TH.accent;
      const stageCol = colFlip(BG, BL, blue);
      stg.style.background = stageCol;
      // The header takes the colour of the stage while the story is on screen, so it never looks like a separate bar.
      {
        const inside = r.top < 140 && r.bottom > 160;
        const paper = i === 8 ? sm(f, 0.3, 0.5) : i > 8 ? 1 : 0;
        const navCol = paper > 0.001 ? colFlip(BL, hexToRgb(TH.paper, [244, 246, 255]), paper) : stageCol;
        const rootEl = document.documentElement;
        if (inside) {
          if (navKey.col !== navCol) { rootEl.style.setProperty("--stage-bg", navCol); navKey.col = navCol; }
          if (navKey.mode !== "stage") { rootEl.dataset.nav = "stage"; navKey.mode = "stage"; }
          const tone = paper > 0.55 ? "paper" : "";
          if (navKey.tone !== tone) { if (tone) rootEl.dataset.navTone = tone; else delete rootEl.dataset.navTone; navKey.tone = tone; }
        } else if (navKey.mode !== "") {
          delete rootEl.dataset.nav; delete rootEl.dataset.navTone; navKey.mode = ""; navKey.tone = "";
        }
      }

      // field of dots
      const dc = blue > 0.5 ? [200, 212, 255] : [160, 178, 255];
      for (const d of dots) {
        const x = d.x * W + (mouse.nx - 0.5) * -34 * d.z;
        const y = (((d.y * H - ps * SUM * H * 0.12 * d.z) % H) + H) % H;
        const a = (0.12 + 0.5 * d.z) * (0.7 + 0.3 * Math.sin(t * 0.0007 + d.ph));
        ctx.fillStyle = `rgba(${dc[0]},${dc[1]},${dc[2]},${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(x, y, 0.6 + 1.5 * d.z, 0, 6.283); ctx.fill();
      }
      if (mouse.mouse && mouse.x > 0) {
        let best = 1e9, bx = 0, by = 0;
        for (const d of dots) {
          const x = d.x * W + (mouse.nx - 0.5) * -34 * d.z, y = (((d.y * H - ps * SUM * H * 0.12 * d.z) % H) + H) % H;
          const dd = Math.hypot(x - mouse.x, y - mouse.y); if (dd < best) { best = dd; bx = x; by = y; }
        }
        if (best < 150) {
          ctx.strokeStyle = `rgba(${dc[0]},${dc[1]},${dc[2]},${((1 - best / 150) * 0.5).toFixed(3)})`;
          ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(mouse.x, mouse.y); ctx.lineTo(bx, by); ctx.stroke();
        }
      }

      // the dial: the subjects we tutor, set in a slowly turning circle
      if (T < 2.6 && showDial()) {
        const d = dial();
        const subs = live.current.subjects;
        const n = Math.max(1, subs.length);
        const intro = 1;
        const fade = 1 - sm(T, 2.2, 2.55);
        const fly = sm(T, 1.6, 2.3);
        spin += 0.0011 + hold * 0.006 + sm(T, 0, 1) * 0.0004;
        const ac = th().accent;
        // two thin rings
        ctx.lineWidth = 1; ctx.strokeStyle = "rgba(147,168,255,.22)";
        // words, rings and centre text vanish the moment the circle starts to break up; only the dots keep flying
        const words = 1 - sm(T, 0.7, 2.15);
        ctx.globalAlpha = intro * words;
        ctx.beginPath(); ctx.arc(d.cx, d.cy, d.R * 0.78, 0, 6.283); ctx.stroke();
        ctx.beginPath(); ctx.arc(d.cx, d.cy, d.R * 0.4, 0, 6.283); ctx.stroke();
        ctx.fillStyle = "#EAF0FF"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = `600 ${Math.round(d.R * 0.11)}px "Bricolage Grotesque", sans-serif`;
        ctx.fillText("Subjects", d.cx, d.cy - d.R * 0.06);
        ctx.fillStyle = "rgba(234,240,255,.6)"; ctx.font = `500 ${Math.round(d.R * 0.08)}px "Bricolage Grotesque", sans-serif`;
        ctx.fillText("we tutor", d.cx, d.cy + d.R * 0.1);
        ctx.globalAlpha = 1;
        const fs = Math.max(12, Math.round(d.R * 0.085));
        for (let k = 0; k < n; k++) {
          const a = -Math.PI / 2 + spin + (k * 2 * Math.PI) / n;
          const rx = d.cx + Math.cos(a) * d.R * 0.78, ry = d.cy + Math.sin(a) * d.R * 0.78;
          const tgt = linePos(k);
          const x = lerp(rx, tgt.x, fly), y = lerp(ry, tgt.y, fly);
          const alpha = intro * fade;
          if (alpha < 0.01) continue;
          const full = subs[k]?.name ?? "";
          // Long names are shortened for the ring, and "Sports, Exercise and Health Science" is shown as SEHS.
          const name = /^sports,?\s+exercise/i.test(full) ? "SEHS" : full.split(/[:,]/)[0].trim();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = k === stuckIdx && T > 1.2 ? ac : "#4a66ff";
          ctx.beginPath(); ctx.arc(x, y, 5 + (k === stuckIdx ? 2 * Math.sin(t * 0.004) : 0), 0, 6.283); ctx.fill();
          if (words > 0.01) {
          ctx.globalAlpha = alpha * words;
          ctx.fillStyle = "#EAF0FF"; ctx.font = `600 ${fs}px "Bricolage Grotesque", sans-serif`;
          const cs = Math.cos(a), right = cs >= -0.15;
          ctx.textAlign = fly > 0.5 ? "center" : right ? "left" : "right"; ctx.textBaseline = "middle";
          const off = fly > 0.5 ? 0 : 14 * (1 - fly);
          ctx.fillText(name, x + (fly > 0.5 ? 0 : (right ? off : -off)), y + (fly > 0.5 ? 16 : 0));
          }
        }
        ctx.globalAlpha = 1;
      }

      // nodes: the working line, then the web of subjects, then they gather into the portrait
      const toLine = sm(T, 3.7, 4.5), toPort = sm(T, 4.65, 5.0);
      const pp = portraitPos();
      const nodeAlpha = (k: number) => sm(T, 2.15 + k * 0.05, 2.5 + k * 0.05) * (1 - sm(T, 5.2, 5.4));
      if (T > 2.1 && T < 5.5) {
        for (let k = 0; k < NN; k++) {
          const a = linePos(k), b = pentPos(k);
          const x = lerp(lerp(a.x, b.x, toLine), pp.x, toPort), y = lerp(lerp(a.y, b.y, toLine), pp.y, toPort);
          nodeScreen[k].x = x; nodeScreen[k].y = y;
        }
        // chain lit part
        const q = sm(T, 3.0, 3.8);
        const chainA = 1 - 0 * q;
        ctx.lineCap = "round";
        edges.forEach(([ea, eb], ei) => {
          const chain = ei < NN - 1;
          const g = chain ? 1 : sm(T, 4.0 + (ei - NN + 1) * 0.06, 4.5 + (ei - NN + 1) * 0.06);
          if (g <= 0.001) return;
          const A = nodeScreen[ea], B = nodeScreen[eb];
          const ea_ = Math.min(nodeAlpha(ea), nodeAlpha(eb));
          const isHot = hov >= 0 && (ea === hov || eb === hov);
          ctx.globalAlpha = ea_ * (chain ? 0.28 + 0.2 * toLine : 0.5 * g) * (isHot ? 2 : 1);
          ctx.strokeStyle = "#93a8ff"; ctx.lineWidth = isHot ? 2 : 1;
          ctx.setLineDash(chain && T < 3.0 && ei >= stuckIdx - 0 && ei >= 1 ? [4, 6] : []);
          ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(A.x + (B.x - A.x) * g, A.y + (B.y - A.y) * g); ctx.stroke();
          ctx.setLineDash([]);
          if (chain && T < 4.4) {
            const seg = clamp(q * (NN - 1) - ei);
            if (seg > 0) {
              ctx.globalAlpha = ea_ * (1 - toLine); ctx.strokeStyle = "#4a66ff"; ctx.lineWidth = 3;
              ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(A.x + (B.x - A.x) * seg, A.y + (B.y - A.y) * seg); ctx.stroke();
            }
          }
        });
        ctx.globalAlpha = 1;

        // the curve f(x) = x³ − 6x, drawn as you rebuild the step
        const gA = sm(T, 3.0, 3.3) * (1 - sm(T, 3.9, 4.3));
        if (gA > 0.01) {
          const gx0 = W > 900 ? W * 0.32 : W * 0.1, gx1 = W > 900 ? W * 0.68 : W * 0.9, gcy = H * 0.5, amp = H * 0.1;
          const prog = sm(T, 3.1, 3.8);
          ctx.globalAlpha = gA; ctx.strokeStyle = "rgba(147,168,255,.18)"; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(gx0, gcy); ctx.lineTo(gx1, gcy); ctx.stroke();
          ctx.strokeStyle = "#93a8ff"; ctx.lineWidth = 3; ctx.shadowColor = "rgba(74,102,255,.9)"; ctx.shadowBlur = 16;
          ctx.beginPath();
          const NS = 90;
          for (let s = 0; s <= NS * prog; s++) {
            const xv = -3.1 + (6.2 * s) / NS, yv = xv * xv * xv - 6 * xv;
            const px = lerp(gx0, gx1, s / NS), py = gcy - (yv / 11.2) * amp;
            if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke(); ctx.shadowBlur = 0;
          if (prog > 0.6) {
            ctx.fillStyle = ACH;
            for (const xv of [-Math.SQRT2, Math.SQRT2]) {
              const yv = xv * xv * xv - 6 * xv, px = lerp(gx0, gx1, (xv + 3.1) / 6.2), py = gcy - (yv / 11.2) * amp;
              ctx.globalAlpha = gA * sm(prog, 0.6, 0.8); ctx.beginPath(); ctx.arc(px, py, 6, 0, 6.283); ctx.fill();
            }
          }
          ctx.globalAlpha = 1;
        }

        // nodes and labels
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        for (let k = 0; k < NN; k++) {
          const al = nodeAlpha(k); if (al < 0.01) continue;
          const { x, y } = nodeScreen[k];
          const isStuck = k === stuckIdx;
          const heal = sm(T, 3.0, 3.4);
          const yellow = isStuck ? 1 - heal : 0;
          const hv = k === hov ? 1 : 0;
          const rad = (9 + 4 * hv) * (1 + (isStuck ? 0.15 * Math.sin(t * 0.005) * yellow : 0));
          ctx.globalAlpha = al;
          if (isStuck && yellow > 0.05) {
            const ph = (t * 0.0012) % 1;
            ctx.strokeStyle = `rgba(${AC[0]},${AC[1]},${AC[2]},${(0.6 * (1 - ph) * yellow).toFixed(3)})`; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(x, y, 12 + ph * 30, 0, 6.283); ctx.stroke();
          }
          ctx.shadowColor = yellow > 0.5 ? `rgba(${AC[0]},${AC[1]},${AC[2]},.8)` : "rgba(74,102,255,.9)"; ctx.shadowBlur = 20 + 10 * hv;
          ctx.fillStyle = colFlip([74, 102, 255], AC, yellow);
          ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0;
          // label
          const narrow = W <= 700;
          const fs = W > 900 ? 15 : narrow ? 13 : 12;
          ctx.font = `500 ${fs}px Inter, system-ui, sans-serif`;
          const stepLabel = 1 - toLine, subj = toLine * (1 - toPort);
          // On a phone the nodes are only ~40px apart, so only every other label is drawn, all above the line
          // (with "stuck here" below), which keeps every word readable.
          if (stepLabel > 0.02 && k < 5 && (!narrow || k % 2 === 0)) {
            const up = narrow ? true : k % 2 === 0;
            ctx.globalAlpha = al * stepLabel; ctx.fillStyle = "#eaf0ff";
            ctx.fillText(STEP_LABELS[k], x, y + (up ? -28 : 28));
            if (isStuck && yellow > 0.1) { ctx.fillStyle = ACH; ctx.globalAlpha = al * stepLabel * yellow; ctx.fillText("stuck here", x, y + 30); }
          } else if (stepLabel > 0.02 && narrow && isStuck && yellow > 0.1) {
            ctx.fillStyle = ACH; ctx.globalAlpha = al * stepLabel * yellow; ctx.fillText("stuck here", x, y + 30);
          }
          if (subj > 0.02) {
            const w2 = web(); const ang = Math.atan2(y - w2.cy, x - w2.cx);
            ctx.globalAlpha = al * subj * (narrow ? sm(T, 4.45, 4.55) : 1); ctx.fillStyle = k === hov ? ACH : "#eaf0ff";
            ctx.font = `600 ${W > 900 ? 17 : 13}px "Bricolage Grotesque", Inter, sans-serif`;
            const fullName = live.current.subjects[k]?.name ?? "";
            const label = narrow ? (/^sports,?\s+exercise/i.test(fullName) ? "SEHS" : fullName.split(/[:,]/)[0].trim()) : fullName;
            ctx.fillText(label, x + Math.cos(ang) * 46, y + Math.sin(ang) * 34 + (Math.sin(ang) > 0.6 ? 6 : 0));
          }
        }
        ctx.globalAlpha = 1;
      }

      // hover detection on the web
      let nh = -1;
      if (T > 4.2 && T < 4.9 && mouse.x > 0) {
        for (let k = 0; k < NN; k++) if (Math.hypot(nodeScreen[k].x - mouse.x, nodeScreen[k].y - mouse.y) < 30) nh = k;
      }
      if (nh !== hov) { hov = nh; setHover(nh); }
      stg.style.cursor = nh >= 0 ? "pointer" : holding ? "grabbing" : "";
      if (say.current) {
        sayPos.x += ((mouse.x > W - 290 ? mouse.x - 278 : mouse.x + 18) - sayPos.x) * 0.2; sayPos.y += (mouse.y + 18 - sayPos.y) * 0.2;
        say.current.style.transform = `translate(${sayPos.x.toFixed(1)}px, ${sayPos.y.toFixed(1)}px)`;
      }

      // hero copy
      if (s0.current) {
        const o = 1 - sm(T, 0.45, 0.95);
        s0.current.style.opacity = String(o);
        s0.current.style.visibility = o < 0.01 ? "hidden" : "visible";
        s0.current.style.transform = `translateY(${(-sm(T, 0, 1) * 60).toFixed(1)}px)`;
      }
      // captions
      if (capEl.current) {
        const cap = live.current.CAPS[i];
        const o = cap ? sm(f, 0.04, 0.22) * (1 - sm(f, 0.84, 0.98)) : 0;
        capEl.current.style.opacity = String(o);
        capEl.current.style.transform = `translateY(${((1 - sm(f, 0.04, 0.22)) * 16 + sm(f, 0.84, 0.98) * -14).toFixed(1)}px)`;
      }
      // portrait
      if (portrait.current) {
        const o = sm(T, 4.75, 5.0) * (1 - sm(T, 5.92, 6.0));
        const s = lerp(0.2, 1, sm(T, 4.75, 5.0));
        portrait.current.style.opacity = String(o);
        portrait.current.style.visibility = o < 0.01 ? "hidden" : "visible";
        portrait.current.style.transform = `translate(-50%,-50%) scale(${s.toFixed(3)})`;
        portrait.current.style.left = pp.x + "px"; portrait.current.style.top = pp.y + "px";
      }
      // drums
      const inA = i === 5 ? sm(f, 0, 0.1) * (1 - sm(f, 0.92, 1)) : 0;
      const inB = i === 6 ? sm(f, 0, 0.1) * (1 - sm(f, 0.92, 1)) : 0;
      drum(drumA.current, itemsA.current, live.current.nA, i === 5 ? f : 0, inA);
      drum(drumB.current, itemsB.current, live.current.nB, i === 6 ? f : 0, inB);
      // prices
      if (prices.current) {
        const o = i === 7 ? sm(f, 0, 0.18) * (1 - sm(f, 0.86, 1)) : 0;
        // The count-up runs on its own clock once the prices appear, so scrolling never changes the numbers.
        if (o > 0.002) { if (priceT0 === null) priceT0 = t; } else priceT0 = null;
        const pe = priceT0 === null ? 0 : (t - priceT0) / 1000;
        prices.current.style.opacity = String(o);
        prices.current.style.visibility = o < 0.01 ? "hidden" : "visible";
        priceNums.current.forEach((el, k) => {
          if (!el) return;
          const raw = live.current.c.prices[k]?.price ?? "";
          const mm = raw.match(/^(\D*)(\d+(?:\.\d+)?)(.*)$/);
          if (!mm) { el.textContent = raw; return; }
          const v = parseFloat(mm[2]) * sm(pe, k * 0.05, 1);
          el.textContent = mm[1] + (mm[2].includes(".") ? v.toFixed(2) : Math.round(v)) + mm[3];
        });
      }
      // outro: a circle opens from the centre
      if (outro.current) {
        const op = i === 8 ? sm(f, 0, 0.5) : i > 8 ? 1 : 0;
        const rad = op * Math.hypot(W, H) * 0.62;
        outro.current.style.clipPath = `circle(${rad.toFixed(1)}px at 50% 46%)`;
        outro.current.style.visibility = op < 0.003 ? "hidden" : "visible";
        outroBits.current.forEach((el, k) => {
          if (!el) return;
          const a = i === 8 ? sm(f, 0.3 + k * 0.07, 0.5 + k * 0.07) : 0;
          el.style.opacity = String(i >= 8 ? a : 0);
          el.style.transform = `translateY(${((1 - a) * 24).toFixed(1)}px)`;
        });
      }
      // progress dots
      if (dotsNav.current) {
        const bs = dotsNav.current.children;
        for (let k = 0; k < bs.length; k++) bs[k].toggleAttribute("data-on", k === i);
        dotsNav.current.dataset.dark = i === 8 && f > 0.35 ? "1" : "0";
      }
    };
    raf = requestAnimationFrame(frame);

    // snap the drums to each stage once scrolling settles
    let idle = 0, snapping = false;
    const snap = () => {
      const { i, f } = sceneAt(ps);
      if (i !== 5 && i !== 6) return;
      const n = i === 5 ? live.current.nA : live.current.nB;
      if (f < 0.06 || f > 0.94) return;
      const raw = clamp((f - 0.12) / 0.76) * (n - 1);
      const k = Math.round(raw);
      const y = scrollYFor(i, 0.12 + (0.76 * k) / Math.max(1, n - 1));
      if (Math.abs(y - window.scrollY) < 3) return;
      snapping = true; setTimeout(() => (snapping = false), 900);
      const L = (window as unknown as { __lenis?: { scrollTo: (y: number, o: object) => void } }).__lenis;
      if (L) L.scrollTo(y, { duration: 0.8, easing: (x: number) => 1 - Math.pow(1 - x, 3) });
      else window.scrollTo({ top: y, behavior: "smooth" });
    };
    const onScroll = () => { if (snapping) return; clearTimeout(idle); idle = window.setTimeout(snap, 170); };
    window.addEventListener("scroll", onScroll, { passive: true });

    const goScene = (k: number, f?: number) => {
      const y = scrollYFor(clamp(k, 0, NSC - 1), f ?? (k === 8 ? 0.6 : k === 0 ? 0 : 0.5));
      const L = (window as unknown as { __lenis?: { scrollTo: (y: number, o: object) => void } }).__lenis;
      if (L) L.scrollTo(y, { duration: 1.6 }); else window.scrollTo({ top: y, behavior: "smooth" });
    };
    (window as unknown as { __storyGo?: typeof goScene }).__storyGo = goScene;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.("input,textarea,select")) return;
      if (e.key !== "j" && e.key !== "k") return;
      const { i } = sceneAt(ps);
      goScene(clamp(i + (e.key === "j" ? 1 : -1), 0, NSC - 1));
    };
    window.addEventListener("keydown", onKey);

    const tick = () => {
      if (clockEl.current) clockEl.current.textContent = new Intl.DateTimeFormat("en-AU", { hour: "numeric", minute: "2-digit", timeZone: "Australia/Melbourne" }).format(new Date());
    };
    tick(); const clock = setInterval(tick, 20000);

    return () => {
      dbg?.remove();
      cancelAnimationFrame(raf); ro.disconnect(); clearInterval(clock); clearTimeout(idle);
      window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp); window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("scroll", onScroll); window.removeEventListener("keydown", onKey);
      root.classList.remove("story-on");
      delete (window as unknown as { __storyGo?: unknown }).__storyGo;
      delete root.dataset.nav; delete root.dataset.navTone;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [NN, allowEmbed, c.storyOn]);

  const go = (k: number, f?: number) => (window as unknown as { __storyGo?: (k: number, f?: number) => void }).__storyGo?.(k, f);
  const copy = async () => {
    if (!email) return;
    try { await navigator.clipboard.writeText(email); } catch { /* ignore */ }
    setCopied(true); setTimeout(() => setCopied(false), 2200);
  };
  const cap = CAPS[scene];
  const hs = hover >= 0 ? subjects[hover] : null;

  return (
    <div className="story-wrap" ref={wrap} style={{ height: `calc(var(--sh) * ${SUM + 1})` }}>
      <div className="stage" ref={stage}>
        <canvas ref={cv} aria-hidden="true" />

        <div className="s0" ref={s0}>
          <div className="eyebrow" data-f="hero.eyebrow">{c.hero.eyebrow}</div>
          <h1 data-f="hero.title">{c.hero.title}</h1>
          <p className="hero-sub" data-f="hero.sub">{c.hero.sub}</p>
          <div className="btn-row">
            <Link href={c.hero.cta1Href} className="btn lg" data-f="hero.cta1Label">{c.hero.cta1Label}</Link>
            <Link href="/#tutor" className="btn ghost lg" onClick={(e) => { e.preventDefault(); go(5, 0.14); }} data-f="hero.cta2Label">{c.hero.cta2Label}</Link>
          </div>
          <div className="muted" style={{ fontSize: 15 }} data-f="hero.note">{c.hero.note}</div>
          <MelbourneTime />
          <div className="scroll-cue" aria-hidden="true" data-f="hero.cue">{c.hero.cue}</div>
        </div>

        <div className={"cap" + (cap?.left ? " al-l" : "")} ref={capEl} aria-live="polite">
          {cap && (
            <div key={scene}>
              {scene === 4 && <div className="eyebrow">My subjects</div>}
              <p className="cap-t" data-f={`caps.${scene - 1}.t`}><Words text={cap.t} /></p>
              <p className="cap-s" data-f={`caps.${scene - 1}.s`}><Words text={cap.s} base={6} /></p>
            </div>
          )}
        </div>

        <div className={"say" + (hs ? " on" : "")} ref={say} aria-hidden="true">
          {hs && (<><b>{hs.name}</b><i>{hs.tag}</i><span>{hs.text}</span></>)}
        </div>

        <div className="portrait" ref={portrait}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={c.tutor.photoUrl} alt="Your tutor" />
        </div>

        <div className="drum-wrap a" ref={drumA}>
          <div className="thread" aria-hidden="true"><i /></div>
          <div className="drum">
            {stagesA.map((s, k) => (
              <div className="drum-item" key={k} ref={(n) => { itemsA.current[k] = n; }}>
                <div className="d-big"><b data-f={s.id === "ib" ? "results.ibas" : s.id === "atar" ? "results.atar" : undefined}>{s.big}</b>{s.small && <small data-f={s.id === "ib" ? "labels.ib" : s.id === "atar" ? "labels.atar" : undefined}>{s.small}</small>}</div>
                <div className="d-body">
                  {s.title && <h2 data-f={s.id === "tutor" ? "tutor.heading" : undefined}>{s.title}</h2>}
                  <p data-f={s.id === "ib" ? "tutor.school" : s.id === "tutor" ? "tutor.bio" : undefined}>{s.text}</p>
                  {s.chips.length > 0 && <><div className="eyebrow" style={{ marginTop: 12 }}>My subjects</div><div className="chips">{s.chips.map((x, j) => <span className="chip" key={j}>{x}</span>)}</div></>}
                  {s.id === "tutor" && <Link href="/tutors/ziad" className="profile-action">View profile and book <span aria-hidden="true">↗</span></Link>}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="drum-wrap" ref={drumB}>
          <div className="thread" aria-hidden="true"><i /></div>
          <div className="drum">
            {stagesB.map((s, k) => (
              <div className="drum-item" key={k} ref={(n) => { itemsB.current[k] = n; }}>
                <div className="d-big"><b>{s.big}</b><small>{k === 0 ? "How you start" : ""}</small></div>
                <div className="d-body">{s.title && <h2 data-f={`steps.${k}.title`}>{s.title}</h2>}<p data-f={`steps.${k}.text`}>{s.text}</p></div>
              </div>
            ))}
          </div>
        </div>

        <div className="prices-scene" ref={prices}>
          <h2 data-f="pricingIntro">{c.pricingIntro}</h2>
          <div className="pr-row">
            {c.prices.slice(0, 4).map((p, k) => (
              <div className={"pr" + (k === 0 ? " hot" : "")} key={k}>
                <span className="pr-n" ref={(n) => { priceNums.current[k] = n; }}>{p.price}</span>
                <b data-f={`prices.${k}.name`}>{p.name}</b>
                <small data-f={`prices.${k}.sub`}>{p.sub}</small>
              </div>
            ))}
          </div>
        </div>

        <div className="outro" ref={outro}>
          <div className="outro-in">
            <p className="lede" data-f="cta.text" ref={(n) => { outroBits.current[0] = n; }}>{c.cta.text}</p>
            <Link href="/book/free" className="mail big" data-f="cta.title" ref={(n) => { outroBits.current[1] = n as HTMLElement | null; }}>{c.cta.title}</Link>
            <div className="outro-links" ref={(n) => { outroBits.current[2] = n; }}>
              <Link href="/tutors" className="lk">Find a tutor</Link>
              <Link href="/apply" className="lk">Become a tutor</Link>
              {email && (
                <button type="button" className="lk" onClick={copy} aria-live="polite">{copied ? "Copied. I’ll take that as a yes." : email}</button>
              )}
              {phone && <span className="lk">{phone}</span>}
            </div>
            <p className="endnote" data-f="endnote" ref={(n) => { outroBits.current[3] = n; }}>
              {c.endnote.split("{time}").map((part, k, a) => <span key={k}>{part}{k < a.length - 1 && <span ref={clockEl} />}</span>)}
            </p>
          </div>
        </div>

        <div className="dots-nav" ref={dotsNav} role="navigation" aria-label="Story">
          {SCENE_NAMES.map((n, k) => (
            <button key={k} type="button" aria-label={`Scene ${k + 1}: ${n}`} onClick={() => go(k)}><i /></button>
          ))}
        </div>

        <div className="sr-only">
          <h2>{c.hero.title}</h2>
          <p>{c.hero.sub}</p>
          {c.caps.map((x, k) => <p key={k}>{x.t.replace(/[{}]/g, "").replace(/\w+\|/, "")} {x.s}</p>)}
          <ul>{subjects.map((s, k) => <li key={k}>{s.name}: {s.text}</li>)}</ul>
          <ul>{stagesB.map((s, k) => <li key={k}>{s.title}: {s.text}</li>)}</ul>
          <ul>{c.prices.map((p, k) => <li key={k}>{p.name}: {p.price}, {p.sub}</li>)}</ul>
        </div>
      </div>
    </div>
  );
}
