// f(x) = x^3 - 6x drawn as a line that traces itself when scrolled into view.
export default function Graph() {
  const pts: string[] = [];
  for (let i = 0; i <= 120; i++) {
    const x = -3 + (6 * i) / 120;
    const y = x ** 3 - 6 * x;
    pts.push(`${(200 + 60 * x).toFixed(1)},${(150 - 12 * y).toFixed(1)}`);
  }
  const d = "M" + pts.join(" L");
  const r = Math.SQRT2;
  const turn = [
    { x: 200 + 60 * r, y: 150 - 12 * (r ** 3 - 6 * r) },
    { x: 200 - 60 * r, y: 150 - 12 * (-(r ** 3) + 6 * r) },
  ];

  return (
    <svg viewBox="0 0 400 300" role="img" aria-label="Graph of f(x) = x cubed minus 6x with turning points at x equals plus and minus root 2" className="graph">
      <g stroke="#1F2E57" strokeWidth="1">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
          <line key={"h" + i} x1="0" x2="400" y1={i * 30} y2={i * 30} />
        ))}
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((i) => (
          <line key={"v" + i} y1="0" y2="300" x1={i * 30 + 10} x2={i * 30 + 10} />
        ))}
      </g>
      <g stroke="#6F81B8" strokeWidth="1.5">
        <line x1="0" x2="400" y1="150" y2="150" />
        <line x1="200" x2="200" y1="0" y2="300" />
      </g>
      <path className="graph-path" d={d} pathLength={1} fill="none" stroke="#7C93FF" strokeWidth="3.5" strokeLinecap="round" />
      {turn.map((t, i) => (
        <g key={i} className="graph-dot">
          <circle cx={t.x} cy={t.y} r="9" fill="#FFD84D" opacity="0.25" />
          <circle cx={t.x} cy={t.y} r="5" fill="#FFD84D" />
        </g>
      ))}
    </svg>
  );
}
