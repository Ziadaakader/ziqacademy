"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { get } from "./util";

export type Ctx = {
  doc: unknown;
  set: (path: string, value: unknown, tag?: string) => void;
  arr: (path: string, fn: (a: unknown[]) => void) => void;
  links: string[];
  colors: string[];
};
export const BuilderCtx = createContext<Ctx>(null as unknown as Ctx);
export const useB = () => useContext(BuilderCtx);

type Base = { label?: string; path: string; hint?: string; tag?: string };

function Wrap({ label, hint, children, inline }: { label?: string; hint?: string; children: ReactNode; inline?: boolean }) {
  return (
    <div className={"fd" + (inline ? " inline" : "")}>
      {label && <span className="fd-l">{label}</span>}
      {children}
      {hint && <small className="fd-h">{hint}</small>}
    </div>
  );
}

export function TextF({ label, path, hint, placeholder, list, max }: Base & { placeholder?: string; list?: boolean; max?: number }) {
  const b = useB(); const id = useId();
  return (
    <Wrap label={label} hint={hint}>
      <input id={id} data-field={path} value={String(get(b.doc, path) ?? "")} placeholder={placeholder} maxLength={max} list={list ? "bd-links" : undefined} onChange={(e) => b.set(path, e.target.value, path)} />
    </Wrap>
  );
}

export function AreaF({ label, path, hint, rows = 3 }: Base & { rows?: number }) {
  const b = useB();
  return (
    <Wrap label={label} hint={hint}>
      <textarea data-field={path} rows={rows} value={String(get(b.doc, path) ?? "")} onChange={(e) => b.set(path, e.target.value, path)} />
    </Wrap>
  );
}

export function NumF({ label, path, hint, min = 0, max = 100, step = 1, unit, slider = true, allowNull }: Base & { min?: number; max?: number; step?: number; unit?: string; slider?: boolean; allowNull?: boolean }) {
  const b = useB();
  const raw = get(b.doc, path);
  const v = typeof raw === "number" ? raw : raw == null ? "" : Number(raw);
  const commit = (s: string) => {
    if (s === "" && allowNull) return b.set(path, null, path);
    const n = Number(s);
    if (Number.isFinite(n)) b.set(path, Math.min(max, Math.max(min, n)), path);
  };
  return (
    <Wrap label={label} hint={hint}>
      <div className="num">
        {slider && <input type="range" min={min} max={max} step={step} value={typeof v === "number" ? v : min} onChange={(e) => commit(e.target.value)} />}
        <input data-field={path} type="number" min={min} max={max} step={step} value={v} onChange={(e) => commit(e.target.value)} />
        {unit && <em>{unit}</em>}
      </div>
    </Wrap>
  );
}

export function SelF({ label, path, options, hint }: Base & { options: [string | number, string][] }) {
  const b = useB();
  const v = get(b.doc, path);
  return (
    <Wrap label={label} hint={hint}>
      <select data-field={path} value={String(v ?? "")} onChange={(e) => { const o = options.find(([k]) => String(k) === e.target.value); b.set(path, o ? o[0] : e.target.value, path); }}>
        {options.map(([k, l]) => <option key={String(k)} value={String(k)}>{l}</option>)}
      </select>
    </Wrap>
  );
}

export function Seg({ label, path, options }: Base & { options: [string | number, string][] }) {
  const b = useB();
  const v = get(b.doc, path);
  return (
    <Wrap label={label}>
      <div className="seg">
        {options.map(([k, l]) => <button type="button" key={String(k)} className={v === k ? "on" : ""} onClick={() => b.set(path, k, path)}>{l}</button>)}
      </div>
    </Wrap>
  );
}

export function CheckF({ label, path, hint }: Base) {
  const b = useB();
  return (
    <Wrap hint={hint} inline>
      <label className="chk"><input data-field={path} type="checkbox" checked={!!get(b.doc, path)} onChange={(e) => b.set(path, e.target.checked, path)} /> <span>{label}</span></label>
    </Wrap>
  );
}

const isHex = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v);
export function ColorF({ label, path, none = "none", hint }: Base & { none?: string }) {
  const b = useB();
  const v = String(get(b.doc, path) ?? "");
  return (
    <Wrap label={label} hint={hint}>
      <div className="clr">
        <label className="sw" style={{ background: v || undefined }} title="Pick a colour">
          <input type="color" value={isHex(v) ? v : "#000000"} onChange={(e) => b.set(path, e.target.value, path)} />
          {!v && <i>{none}</i>}
        </label>
        <input data-field={path} value={v} placeholder="#rrggbb" onChange={(e) => b.set(path, e.target.value, path)} />
        {v && <button type="button" className="x" title="Clear" onClick={() => b.set(path, "")}>×</button>}
      </div>
      <div className="pal">
        {b.colors.map((c) => <button type="button" key={c} style={{ background: c }} title={c} onClick={() => b.set(path, c)} />)}
      </div>
    </Wrap>
  );
}

export function ImgF({ label, path, hint }: Base) {
  const b = useB();
  const v = String(get(b.doc, path) ?? "");
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const upload = async (f: File) => {
    setBusy(true); setErr("");
    try {
      const fd = new FormData(); fd.append("file", f);
      const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Upload failed");
      b.set(path, j.url);
    } catch (e) { setErr(e instanceof Error ? e.message : "Upload failed"); }
    setBusy(false);
  };
  return (
    <Wrap label={label} hint={hint}>
      <div className="img">
        {v ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={v} alt="" /> : <div className="img-ph">No image</div>}
        <div className="img-c">
          <input data-field={path} value={v.startsWith("data:") ? "(embedded image)" : v} placeholder="Paste a link, or upload" onChange={(e) => b.set(path, e.target.value, path)} />
          <div className="row2">
            <button type="button" onClick={() => file.current?.click()} disabled={busy}>{busy ? "Uploading…" : "Upload"}</button>
            {v && <button type="button" onClick={() => b.set(path, "")}>Remove</button>}
          </div>
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
          {err && <small className="err">{err}</small>}
        </div>
      </div>
    </Wrap>
  );
}

export function Group({ title, open, onToggle, children, right }: { title: string; open: boolean; onToggle: () => void; children: ReactNode; right?: ReactNode }) {
  return (
    <section className={"grp" + (open ? " open" : "")}>
      <header>
        <button type="button" className="grp-t" onClick={onToggle} aria-expanded={open}><i>{open ? "▾" : "▸"}</i>{title}</button>
        {right}
      </header>
      {open && <div className="grp-b">{children}</div>}
    </section>
  );
}

// A list the user can add to, remove from and reorder. Each row draws its own fields.
export function ListF({ label, path, render, make, max = 40, titleOf, min = 0 }: { label: string; path: string; render: (i: number) => ReactNode; make: () => unknown; max?: number; titleOf: (i: number) => string; min?: number }) {
  const b = useB();
  const items = (get(b.doc, path) as unknown[]) ?? [];
  const [open, setOpen] = useState<number | null>(null);
  // the preview asks for a field inside one of the rows: open that row
  useEffect(() => {
    const on = (e: Event) => {
      const f = (e as CustomEvent<string>).detail;
      if (f.startsWith(path + ".")) { const i = Number(f.slice(path.length + 1).split(".")[0]); if (Number.isFinite(i)) setOpen(i); }
    };
    window.addEventListener("bd:focus", on);
    return () => window.removeEventListener("bd:focus", on);
  }, [path]);
  return (
    <div className="lst">
      <div className="lst-h"><span className="fd-l">{label}</span><button type="button" disabled={items.length >= max} onClick={() => { b.arr(path, (a) => a.push(make())); setOpen(items.length); }}>+ Add</button></div>
      {items.map((_, i) => (
        <div key={i} className={"li" + (open === i ? " open" : "")}>
          <div className="li-h">
            <button type="button" className="li-t" onClick={() => setOpen(open === i ? null : i)}>{titleOf(i) || `Item ${i + 1}`}</button>
            <button type="button" title="Move up" disabled={i === 0} onClick={() => b.arr(path, (a) => { const [x] = a.splice(i, 1); a.splice(i - 1, 0, x); })}>↑</button>
            <button type="button" title="Move down" disabled={i === items.length - 1} onClick={() => b.arr(path, (a) => { const [x] = a.splice(i, 1); a.splice(i + 1, 0, x); })}>↓</button>
            <button type="button" title="Remove" disabled={items.length <= min} onClick={() => b.arr(path, (a) => { a.splice(i, 1); })}>×</button>
          </div>
          {open === i && <div className="li-b">{render(i)}</div>}
        </div>
      ))}
      {items.length === 0 && <small className="fd-h">Nothing here yet.</small>}
    </div>
  );
}
