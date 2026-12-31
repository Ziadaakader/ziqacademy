"use client";

import type { ReactNode } from "react";

export type SectionState = "pending" | "open" | "done";

// One step of a long form. Only the open step shows its fields. Finished steps fold up to a one-line summary with an Edit button.
export function Section({ n, title, state, summary, onEdit, children, id }: { n: number; title: string; state: SectionState; summary?: string; onEdit: () => void; children: ReactNode; id: string }) {
  return (
    <section className={"fk-sec " + state} id={id}>
      <button type="button" className="fk-head" aria-expanded={state === "open"} aria-controls={id + "-body"} disabled={state === "pending"} onClick={() => state === "done" && onEdit()}>
        <span className="fk-dot" aria-hidden="true">{state === "done" ? "✓" : n}</span>
        <span className="fk-title">{title}</span>
        <span className="fk-meta">
          {state === "pending" && "Next"}
          {state === "done" && <><span className="fk-sum">{summary}</span><span className="fk-edit">Edit</span></>}
        </span>
      </button>
      <div className="fk-body" id={id + "-body"} aria-hidden={state !== "open"}>
        <div className="fk-inner">{state === "open" && children}</div>
      </div>
    </section>
  );
}

export type Opt = { value: string; label: string; sub?: string; icon?: ReactNode };

// Big choices side by side instead of a drop-down menu.
export function Tiles({ name, legend, value, onChange, options, big }: { name: string; legend: string; value: string; onChange: (v: string) => void; options: Opt[]; big?: boolean }) {
  return (
    <fieldset className="fk-tiles-wrap">
      <legend>{legend}</legend>
      <div className={"fk-tiles" + (big ? " big" : "")}>
        {options.map((o) => (
          <label key={o.value} className={"fk-tile" + (value === o.value ? " on" : "")}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.icon && <span className="fk-ico" aria-hidden="true">{o.icon}</span>}
            <b>{o.label}</b>
            {o.sub && <small>{o.sub}</small>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// Tap to select several, instead of a multi-select box.
export function Chips({ legend, values, onToggle, options, hint }: { legend: string; values: string[]; onToggle: (v: string) => void; options: string[]; hint?: string }) {
  return (
    <fieldset className="fk-tiles-wrap">
      <legend>{legend}</legend>
      {hint && <p className="fk-hint">{hint}</p>}
      <div className="fk-chips">
        {options.map((o) => (
          <label key={o} className={"fk-chip" + (values.includes(o) ? " on" : "")}>
            <input type="checkbox" checked={values.includes(o)} onChange={() => onToggle(o)} />
            {o}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className={"fk-field" + (error ? " bad" : "")}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? <p className="fk-err" role="alert">{error}</p> : hint ? <p className="fk-hint">{hint}</p> : null}
    </div>
  );
}

export const StudentIcon = (
  <svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="24" cy="15" r="7" /><path d="M10 40c1-8 7-12 14-12s13 4 14 12" /><path d="M31 9l4-3M34 14l5-1" /></svg>
);
export const ParentIcon = (
  <svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="17" cy="14" r="6" /><path d="M5 38c.8-7 5-10.5 12-10.5S28.2 31 29 38" /><circle cx="35" cy="22" r="4.5" /><path d="M29.5 38c.5-4.5 2.8-7 5.5-7s5 2.5 5.5 7" /></svg>
);
