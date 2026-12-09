// A line over time. Plain SVG, no chart library.

export interface TrendSeries {
  label: string
  color: string
  points: { at: string; value: number | null }[]
}

export function TrendChart({
  series,
  min,
  max,
  invert = false,
  format = (v) => String(v),
  empty = "Scan again, or turn on weekly tracking, to see the trend.",
}: {
  series: TrendSeries[]
  min: number
  max: number
  /** Lower is better (ranks): draw the best value at the top. */
  invert?: boolean
  format?: (v: number) => string
  empty?: string
}) {
  const all = series.flatMap((s) => s.points.filter((p) => p.value !== null))
  if (all.length < 2) return <p className="text-sm text-slate-500">{empty}</p>
  const W = 640
  const H = 200
  const pad = { l: 40, r: 12, t: 10, b: 26 }
  const ts = all.map((p) => new Date(p.at).getTime())
  const t0 = Math.min(...ts)
  const t1 = Math.max(...ts)
  const x = (t: number) => pad.l + ((t - t0) / Math.max(1, t1 - t0)) * (W - pad.l - pad.r)
  const y = (v: number) => {
    const f = (v - min) / Math.max(1e-9, max - min)
    return pad.t + (invert ? f : 1 - f) * (H - pad.t - pad.b)
  }
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((g) => min + g * (max - min))
  const fmt = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" })
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Trend over time">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="#e2e8f0" />
            <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill="#64748b">
              {format(Math.round(v * 10) / 10)}
            </text>
          </g>
        ))}
        <text x={pad.l} y={H - 6} fontSize="10" fill="#64748b">
          {fmt(t0)}
        </text>
        <text x={W - pad.r} y={H - 6} fontSize="10" fill="#64748b" textAnchor="end">
          {fmt(t1)}
        </text>
        {series.map((s) => {
          const pts = s.points
            .filter((p): p is { at: string; value: number } => p.value !== null)
            .map((p) => ({ t: new Date(p.at).getTime(), v: p.value }))
          const d = pts.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ")
          return (
            <g key={s.label}>
              <path d={d} fill="none" stroke={s.color} strokeWidth="2" />
              {pts.map((p, i) => (
                <circle key={i} cx={x(p.t)} cy={y(p.v)} r="3" fill={s.color}>
                  <title>{`${s.label} ${fmt(p.t)}: ${format(p.v)}`}</title>
                </circle>
              ))}
            </g>
          )
        })}
      </svg>
      {series.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
          {series.map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export const PALETTE = ["#2563eb", "#16a34a", "#ea580c", "#9333ea", "#0891b2", "#db2777", "#65a30d", "#ca8a04"]
