/** Dependency-free accessible bar chart. Supports stacked series. */
export type BarDatum = { label: string; values: number[] };
export function Bars({ data, series, height = 180, format = (n: number) => String(n), title }: { data: BarDatum[]; series: { name: string; color: string }[]; height?: number; format?: (n: number) => string; title: string }) {
  const W = 640, P = { l: 8, r: 8, t: 10, b: 24 }; const totals = data.map((d) => d.values.reduce((a, b) => a + b, 0)); const max = Math.max(...totals, 1);
  const bw = (W - P.l - P.r) / Math.max(data.length, 1); const H = height;
  if (!data.length || totals.every((t) => t === 0)) return <p className="rounded-lg bg-surface p-6 text-center text-sm text-ink-muted">No data in this period yet.</p>;
  const step = Math.ceil(data.length / 8);
  return (<figure><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}. ${data.map((d, i) => `${d.label}: ${format(totals[i]!)}`).join('; ')}`} className="w-full">
    {data.map((d, i) => { let y = H - P.b; return <g key={i}>{d.values.map((v, s) => { const h = (v / max) * (H - P.t - P.b); y -= h; return h > 0 ? <rect key={s} x={P.l + i * bw + bw * 0.15} y={y} width={bw * 0.7} height={h} fill={series[s]!.color} rx="2"><title>{`${d.label} · ${series[s]!.name}: ${format(v)}`}</title></rect> : null; })}
      {i % step === 0 && <text x={P.l + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="rgb(var(--ink-muted))">{d.label}</text>}</g>; })}
    <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} stroke="rgb(var(--line))" /></svg>
    <figcaption className="mt-1 flex flex-wrap items-center gap-3 text-xs text-ink-muted">{series.map((s) => <span key={s.name} className="inline-flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />{s.name}</span>)}<span>Peak {format(max)}</span></figcaption></figure>);
}
export function HBars({ rows, format = (n: number) => String(n) }: { rows: { label: string; value: number }[]; format?: (n: number) => string }) {
  const max = Math.max(...rows.map((r) => r.value), 1); if (!rows.length || rows.every((r) => r.value === 0)) return <p className="rounded-lg bg-surface p-6 text-center text-sm text-ink-muted">No data in this period yet.</p>;
  return <ul className="space-y-2">{rows.map((r) => <li key={r.label} className="text-sm"><div className="flex justify-between"><span className="truncate pr-2">{r.label}</span><span className="font-semibold">{format(r.value)}</span></div><div className="mt-1 h-2 rounded-full bg-surface"><div className="h-2 rounded-full bg-brand" style={{ width: `${(r.value / max) * 100}%` }} /></div></li>)}</ul>;
}
