// The Project ?? mark: 45 ticks, one per IB point, growing as they go round.
// When results are out, change the "??" below (and in the wordmark) to the real score.

function mix(a: string, b: string, t: number): string {
  const parse = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = parse(a);
  const B = parse(b);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

export type Tick = { x1: number; y1: number; x2: number; y2: number; color: string };

// dark = for dark backgrounds (light blue ticks), otherwise navy to blue ticks.
export function tickData(dark: boolean): Tick[] {
  const from = dark ? "#5C74FF" : "#14213D";
  const to = dark ? "#D4DCFF" : "#2B3FE0";
  return Array.from({ length: 45 }, (_, i) => {
    const angle = ((-90 + i * 8) * Math.PI) / 180;
    const r1 = 31;
    const r2 = 38 + 16 * (i / 44);
    return {
      x1: 60 + r1 * Math.cos(angle),
      y1: 60 + r1 * Math.sin(angle),
      x2: 60 + r2 * Math.cos(angle),
      y2: 60 + r2 * Math.sin(angle),
      color: mix(from, to, i / 44),
    };
  });
}

export function Logo({ size = 44, dark = true }: { size?: number | string; dark?: boolean }) {
  return <img src={dark ? "/brand/ziq-dark-clear.svg" : "/brand/ziq-light.svg"} alt="ZIQ Academy" style={{ display:"block", width:size, height:"auto" }} />;
}
export function Wordmark({ size = 24 }: { size?: number }) {
  return <span className="ziq-wordmark" style={{ fontSize:size }}>ZIQ <small>ACADEMY</small></span>;
}
