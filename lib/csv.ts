// CSV export of every finished scan: one row per keyword per scan.

import type { ScanRow } from "./scans"

function cell(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function scansCsv(rows: Pick<ScanRow, "completed_at" | "keyword" | "engine" | "grid_size" | "radius_miles" | "solv" | "arp" | "atrp" | "found_in" | "total_points" | "source">[]): string {
  const header = ["date", "keyword", "map", "grid", "radius_miles", "solv_pct", "arp", "atrp", "points_found", "points_total", "source"]
  const lines = rows.map((r) =>
    [r.completed_at?.slice(0, 10), r.keyword, r.engine ?? "google", r.grid_size, r.radius_miles, r.solv, r.arp, r.atrp, r.found_in, r.total_points, r.source]
      .map(cell)
      .join(","),
  )
  return [header.join(","), ...lines].join("\n") + "\n"
}
