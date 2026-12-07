/** Dependency-free accessible SVG line chart for numeric time series. */
export function LineChart({ points, unit, label }: { points: { date: string; value: number }[]; unit: string; label: string }) {
  if (points.length < 2) return <p className="text-sm text-ink-muted">Add at least two measurements to see a trend.</p>;
  const W = 640, H = 220, P = { l: 44, r: 16, t: 16, b: 32 };
  const vs = points.map((p) => p.value); let min = Math.min(...vs), max = Math.max(...vs); if (min === max) { min -= 1; max += 1; }
  const pad = (max - min) * 0.15; min -= pad; max += pad;
  const t0 = new Date(points[0]!.date).getTime(), t1 = new Date(points[points.length - 1]!.date).getTime() || t0 + 1;
  const x = (d: string) => P.l + ((new Date(d).getTime() - t0) / Math.max(t1 - t0, 1)) * (W - P.l - P.r);
  const y = (v: number) => P.t + (1 - (v - min) / (max - min)) * (H - P.t - P.b);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const ticks = [min, (min + max) / 2, max];
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}: ${points.map((p) => `${p.date} ${p.value}${unit}`).join(', ')}`} className="w-full">
        {ticks.map((t) => <g key={t}><line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="rgb(var(--line))" /><text x={P.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="rgb(var(--ink-muted))">{t.toFixed(1)}</text></g>)}
        <path d={path} fill="none" stroke="rgb(var(--brand))" strokeWidth="2.5" strokeLinejoin="round" />
        {points.map((p) => <circle key={p.date + p.value} cx={x(p.date)} cy={y(p.value)} r="4" fill="white" stroke="rgb(var(--brand))" strokeWidth="2"><title>{`${p.date}: ${p.value}${unit}`}</title></circle>)}
        <text x={P.l} y={H - 8} fontSize="11" fill="rgb(var(--ink-muted))">{points[0]!.date}</text><text x={W - P.r} y={H - 8} textAnchor="end" fontSize="11" fill="rgb(var(--ink-muted))">{points[points.length - 1]!.date}</text>
      </svg>
      <figcaption className="mt-1 text-xs text-ink-muted">{label} ({unit}) — recorded values only</figcaption>
    </figure>
  );
}
