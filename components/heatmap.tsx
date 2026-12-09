// A geogrid as a heatmap: one circle per grid point, numbered with the
// business's Google Maps rank there. Plain SVG, so it prints and needs no map
// tiles or API key. The centre point is the business's own address.

import { BAND_COLOR, rankBand, rankLabel } from "@/lib/grid"

export function Heatmap({ grid, size = 280, label }: { grid: number[][]; size?: number; label?: string }) {
  const n = grid.length
  if (!n) return <div className="grid place-items-center text-sm text-slate-400" style={{ width: size, height: size }}>No grid</div>
  const cell = size / n
  const r = Math.max(6, cell * 0.4)
  const mid = Math.floor(n / 2)
  const font = Math.max(8, Math.min(14, cell * 0.36))
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      role="img"
      aria-label={label ?? "Rank at each grid point"}
      className="max-w-full rounded-lg bg-slate-50"
    >
      {grid.map((row, i) =>
        row.map((rank, j) => {
          const cx = j * cell + cell / 2
          const cy = i * cell + cell / 2
          return (
            <g key={`${i}-${j}`}>
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill={BAND_COLOR[rankBand(rank)]}
                stroke={i === mid && j === mid ? "#0f172a" : "white"}
                strokeWidth={i === mid && j === mid ? 2.5 : 1.5}
              >
                <title>{rank > 0 ? `Rank ${rank}` : "Not in the top 20"}</title>
              </circle>
              {cell >= 18 && (
                <text x={cx} y={cy + font * 0.35} textAnchor="middle" fontSize={font} fontWeight="700" fill="white">
                  {rankLabel(rank)}
                </text>
              )}
            </g>
          )
        }),
      )}
    </svg>
  )
}

export function HeatmapLegend() {
  const items: [string, string][] = [
    [BAND_COLOR.top3, "1–3 (map pack)"],
    [BAND_COLOR.top10, "4–10"],
    [BAND_COLOR.top20, "11–20"],
    [BAND_COLOR.none, "Not in top 20"],
  ]
  return (
    <div className="flex flex-wrap gap-4 text-xs text-slate-600">
      {items.map(([c, l]) => (
        <span key={l} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />
          {l}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full border-2 border-slate-900" />
        Business location
      </span>
    </div>
  )
}
