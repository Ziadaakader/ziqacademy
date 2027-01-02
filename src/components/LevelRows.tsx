"use client";

import { useState } from "react";
import type { Course, Level } from "@/lib/levels";
import { CURRICULUM } from "@/lib/levels";

export type LevelValue = Record<string, Level | "">;

// One row per subject. The tutor (or student) taps Not yet, SL or HL.
// mode "tutor": the level is the highest they studied. HL covers SL too, SL covers SL only.
// mode "student": the level they are studying.
export default function LevelRows({ courses, value, onChange, defaultValue, name, mode = "tutor" }: {
  courses: Course[];
  value?: LevelValue;
  onChange?: (v: LevelValue) => void;
  defaultValue?: LevelValue;
  name?: string; // when set, the choices are also posted with a normal form as `name` = "Chemistry|HL"
  mode?: "tutor" | "student";
}) {
  const [inner, setInner] = useState<LevelValue>(defaultValue ?? {});
  const v = value ?? inner;
  const pick = (key: string, lvl: Level | "") => {
    const next = { ...v, [key]: lvl };
    if (!lvl) delete next[key];
    setInner(next);
    onChange?.(next);
  };
  return (
    <div className="lv" role="group" aria-label={mode === "tutor" ? "Subjects and levels you can tutor" : "Subjects and levels"}>
      {courses.map((c) => {
        const cur = v[c.key] ?? "";
        const opts: (Level | "")[] = ["", ...c.levels];
        return (
          <div className={"lv-row" + (cur ? " on" : "")} key={c.key}>
            <div className="lv-name">
              <b>{CURRICULUM} {c.base}</b>
              {mode === "tutor" && cur === "HL" && <small>Teaches HL and SL</small>}
              {mode === "tutor" && cur === "SL" && <small>Teaches SL</small>}
            </div>
            <div className="lv-seg" role="radiogroup" aria-label={`${CURRICULUM} ${c.base} level`}>
              {opts.map((o) => (
                <label key={o || "none"} className={cur === o ? "sel" : ""}>
                  <input type="radio" name={`lv_${c.key}`} checked={cur === o} onChange={() => pick(c.key, o)} />
                  {o || (mode === "tutor" ? "Not yet" : "No")}
                </label>
              ))}
            </div>
            {name && cur && <input type="hidden" name={name} value={`${c.base}|${cur}`} />}
          </div>
        );
      })}
    </div>
  );
}
