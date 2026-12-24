import type { CSSProperties, ReactNode } from "react";
import type { Block, CEl, Item, P } from "@/lib/cms";
import Lnk from "@/components/Lnk";

// Draws blocks. Used by the live pages and by the builder's preview, so what you edit is what visitors get.
// No hooks in here, so it works on the server as well as in the browser.

const MAXW = { narrow: 720, normal: 1160, wide: 1440, full: 0 } as const;

// ---- tiny markdown: paragraphs, "- " bullets, **bold**, *italic*, [label](link)
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let last = 0, m: RegExpExecArray | null, n = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (t.startsWith("**")) out.push(<strong key={key + n++}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith("*")) out.push(<em key={key + n++}>{t.slice(1, -1)}</em>);
    else {
      const lm = t.match(/^\[([^\]]+)\]\(([^)]+)\)$/)!;
      const href = /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i.test(lm[2]) ? lm[2] : "#";
      out.push(<Lnk key={key + n++} href={href}>{lm[1]}</Lnk>);
    }
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
export function Rich({ text }: { text: string }) {
  const paras = text.split(/\n{2,}/);
  return (
    <>
      {paras.map((para, i) => {
        const lines = para.split("\n");
        if (lines.every((l) => /^\s*[-•]\s+/.test(l))) {
          return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-•]\s+/, ""), `${i}-${j}`)}</li>)}</ul>;
        }
        return <p key={i}>{lines.map((l, j) => <span key={j}>{j > 0 && <br />}{inline(l, `${i}-${j}`)}</span>)}</p>;
      })}
    </>
  );
}

function videoEmbed(url: string): { kind: "iframe" | "video"; src: string } | null {
  if (!url) return null;
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,15})/);
  if (yt) return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${yt[1]}` };
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) return { kind: "iframe", src: `https://player.vimeo.com/video/${vm[1]}` };
  if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) return { kind: "video", src: url };
  return null;
}

// ---- free canvas
const pct = (v: number) => `${(v * 100).toFixed(4)}%`;
function CanvasView({ p, editing }: { p: P; editing?: boolean }) {
  const H: number = p.h;
  const els: CEl[] = (p.els ?? []).filter((e: CEl) => !e.hidden);
  const rank = new Map([...els].sort((a, b) => a.y - b.y || a.x - b.x).map((e, i) => [e.id, i]));
  return (
    <div className={"cv" + (p.mobile === "stack" ? " stack" : "")} style={{ aspectRatio: `1200 / ${H}` }} data-cv-h={H}>
      {els.map((e, i) => {
        const css = {
          left: pct(e.x / 1200), top: pct(e.y / H), width: pct(e.w / 1200), height: pct(e.h / H),
          transform: e.rot ? `rotate(${e.rot}deg)` : undefined, order: rank.get(e.id),
          ["--op" as string]: e.op, ["--ar" as string]: `${e.w} / ${e.h}`, ["--fs" as string]: e.fs, ["--i" as string]: i,
        } as CSSProperties;
        const font = e.font === "display" ? '"Bricolage Grotesque", system-ui, sans-serif' : "Inter, system-ui, sans-serif";
        const box: CSSProperties = {
          background: e.bg || undefined,
          borderRadius: e.shape === "ellipse" && e.kind === "shape" ? "50%" : e.radius ? `${e.radius / 12}cqw` : undefined,
          border: e.bw ? `${e.bw / 12}cqw solid ${e.bc}` : undefined,
          boxShadow: e.shadow ? "0 1.6cqw 4cqw rgba(0,0,0,.38)" : undefined,
        };
        const textCss: CSSProperties = { fontSize: `${e.fs / 12}cqw`, fontWeight: e.fw, color: e.color, textAlign: e.align, lineHeight: e.lh, letterSpacing: e.ls ? `${e.ls / 12}cqw` : undefined, fontFamily: font };
        let inner: ReactNode = null;
        if (e.kind === "text") inner = <div className="cv-t" data-edit="text" style={{ ...textCss, ...box }}>{e.text}</div>;
        else if (e.kind === "image") inner = e.src
          // eslint-disable-next-line @next/next/no-img-element
          ? <img className="cv-i" src={e.src} alt={e.name || ""} style={{ ...box, objectFit: e.fit }} draggable={false} />
          : <div className="cv-ph" style={box}>{editing ? "Add an image" : ""}</div>;
        else if (e.kind === "shape") inner = <div className="cv-s" style={box} />;
        else inner = e.href && !editing
          ? <Lnk href={e.href} className="cv-b" style={{ ...textCss, ...box }}>{e.text}</Lnk>
          : <div className="cv-b" data-edit="text" style={{ ...textCss, ...box }}>{e.text}</div>;
        return (
          <div key={e.id} className={`cv-el cv-${e.kind}`} data-el={e.id} data-a={!editing && e.anim !== "none" ? e.anim : undefined} style={css}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}

// ---- items
function Cards({ p }: { p: P }) {
  const items: Item[] = p.items;
  const v: string = p.variant;
  return (
    <div className="bk-grid" style={{ ["--cols" as string]: p.cols }}>
      {items.map((it, i) => {
        const body = (
          <>
            {v === "photo" && it.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="bk-card-img" src={it.image} alt="" />
            )}
            {v === "step" && <div className="eyebrow">Step {i + 1}</div>}
            {v !== "step" && v !== "price" && it.tag && <div className="eyebrow">{it.tag}</div>}
            {v === "price" ? (
              <>
                <h3 data-edit={`items.${i}.title`}>{it.title}</h3>
                <div className="bk-price">{it.tag}</div>
                <div className="bk-sub">{it.text}</div>
              </>
            ) : (
              <>
                <h3 data-edit={`items.${i}.title`}>{it.title}</h3>
                <p data-edit={`items.${i}.text`}>{it.text}</p>
              </>
            )}
          </>
        );
        const cls = `bk-card v-${v}${v === "plain" ? "" : " glow"}${v === "price" && i === 0 ? " hot" : ""}`;
        return it.href ? <Lnk key={i} href={it.href} className={cls}>{body}</Lnk> : <div key={i} className={cls}>{body}</div>;
      })}
    </div>
  );
}

function Buttons({ p, a = "btn1", b = "btn2", big = true }: { p: P; a?: string; b?: string; big?: boolean }) {
  const A = p[a + "Label"], B = p[b + "Label"];
  if (!A && !B) return null;
  return (
    <div className="btn-row">
      {A && <Lnk href={p[a + "Href"] || "#"} className={"btn" + (big ? " lg" : "")} edit={a + "Label"}>{A}</Lnk>}
      {B && <Lnk href={p[b + "Href"] || "#"} className={"btn ghost" + (big ? " lg" : "")} edit={b + "Label"}>{B}</Lnk>}
    </div>
  );
}

function Inner({ b, editing }: { b: Block; editing?: boolean }) {
  const p = b.p;
  switch (b.type) {
    case "hero":
      return (
        <div className={"bk-hero-in" + (p.image ? " has-img" : "")}>
          <div className="bk-hero-copy">
            {p.eyebrow && <div className="eyebrow" data-edit="eyebrow">{p.eyebrow}</div>}
            <h1 data-edit="title" style={p.size ? { fontSize: p.size } : undefined}>{p.title}</h1>
            {p.text && <p className="lead" data-edit="text">{p.text}</p>}
            <Buttons p={p} />
          </div>
          {p.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="bk-hero-img" src={p.image} alt="" />
          )}
        </div>
      );
    case "heading": {
      const Tag = (`h${p.level}` as "h1" | "h2" | "h3");
      return <Tag data-edit="text" style={p.size ? { fontSize: p.size } : undefined}>{p.text}</Tag>;
    }
    case "text":
      return <div className="bk-rich" data-edit="text" style={p.size ? { fontSize: p.size } : undefined}><Rich text={p.text} /></div>;
    case "image": {
      const img = p.src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.src} alt={p.alt} style={{ aspectRatio: p.ratio === "auto" ? undefined : p.ratio, objectFit: p.fit }} draggable={false} />
      ) : (
        <div className="bk-empty" style={{ aspectRatio: p.ratio === "auto" ? "16 / 9" : p.ratio }}>{editing ? "Choose an image in the panel on the right" : ""}</div>
      );
      return (
        <figure className="bk-figure" style={p.maxW ? { maxWidth: p.maxW } : undefined}>
          {p.href && !editing ? <Lnk href={p.href}>{img}</Lnk> : img}
          {p.caption && <figcaption>{p.caption}</figcaption>}
        </figure>
      );
    }
    case "button":
      return <Lnk href={p.href || "#"} className={"btn" + (p.variant === "ghost" ? " ghost" : p.variant === "light" ? " light" : "")} style={{ fontSize: p.size }} edit="label">{p.label}</Lnk>;
    case "cards":
      return (
        <>
          {(p.heading || p.intro) && (
            <div className="bk-head">
              {p.heading && <h2 data-edit="heading">{p.heading}</h2>}
              {p.intro && <p className="lead" data-edit="intro">{p.intro}</p>}
            </div>
          )}
          <Cards p={p} />
        </>
      );
    case "stats":
      return (
        <>
          {p.heading && <div className="bk-head"><h2 data-edit="heading">{p.heading}</h2></div>}
          <div className="bk-stats">
            {(p.items as Item[]).map((it, i) => (
              <div className="bk-stat" key={i}><b data-edit={`items.${i}.title`}>{it.title}</b><span data-edit={`items.${i}.text`}>{it.text}</span></div>
            ))}
          </div>
        </>
      );
    case "faq":
      return (
        <div className="faq">
          {p.heading && <h2 data-edit="heading">{p.heading}</h2>}
          <div>
            {(p.items as Item[]).map((it, i) => (
              <details key={i}><summary>{it.title}</summary><p>{it.text}</p></details>
            ))}
          </div>
        </div>
      );
    case "cta":
      return (
        <div className="bk-cta">
          <h2 data-edit="title">{p.title}</h2>
          {p.text && <p data-edit="text">{p.text}</p>}
          <Buttons p={p} />
        </div>
      );
    case "video": {
      const v = videoEmbed(p.url);
      return (
        <figure className="bk-figure">
          <div className="bk-video" style={{ aspectRatio: p.ratio }}>
            {v?.kind === "iframe" && <iframe src={v.src} title={p.caption || "Video"} allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowFullScreen loading="lazy" />}
            {v?.kind === "video" && <video src={v.src} controls playsInline />}
            {!v && <div className="bk-empty">{editing ? "Paste a YouTube, Vimeo or .mp4 link in the panel" : ""}</div>}
          </div>
          {p.caption && <figcaption>{p.caption}</figcaption>}
        </figure>
      );
    }
    case "spacer": return <div style={{ height: p.height }} />;
    case "divider": return <hr className="bk-hr" />;
    case "html": return <div className="bk-html" dangerouslySetInnerHTML={{ __html: p.html }} />;
    case "canvas": return <CanvasView p={p} editing={editing} />;
  }
}

export function BlockView({ b, editing }: { b: Block; editing?: boolean }) {
  const s = b.style;
  const hasCanvasAnim = b.type === "canvas" && (b.p.els as CEl[]).some((e) => e.anim !== "none");
  const animated = !editing && (s.anim !== "none" || hasCanvasAnim);
  const fill: CSSProperties = {
    background: s.bgImage
      ? `${s.overlay ? `linear-gradient(rgba(5,11,26,${s.overlay / 100}),rgba(5,11,26,${s.overlay / 100})), ` : ""}url("${s.bgImage}") center / cover${s.bg ? `, ${s.bg}` : ""}`
      : s.bg || undefined,
    color: s.color || undefined,
  };
  const max = MAXW[s.width];
  const cls = ["bk", `bk-${b.type}`, s.hide === "mobile" ? "hide-m" : "", s.hide === "desktop" ? "hide-d" : "", animated ? "rv" : ""].filter(Boolean).join(" ");
  return (
    <section
      id={s.anchor || undefined}
      className={cls}
      data-block={b.id}
      data-anim={s.anim}
      style={{ ["--py" as string]: `${s.padY}px`, ...(s.panel ? {} : fill) } as CSSProperties}
    >
      <div className="bk-wrap" style={max ? { maxWidth: max } : { maxWidth: "none", paddingInline: 0 }}>
        <div
          className={"bk-panel" + (s.panel ? " is-panel" : "")}
          data-align={s.align}
          style={s.panel ? ({ ...fill, borderRadius: s.radius } as CSSProperties) : undefined}
        >
          <Inner b={b} editing={editing} />
        </div>
      </div>
    </section>
  );
}

export function BlockList({ blocks, editing }: { blocks: Block[]; editing?: boolean }) {
  return <>{blocks.map((b) => <BlockView key={b.id} b={b} editing={editing} />)}</>;
}
