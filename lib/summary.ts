// What the business page and the client report show: each keyword's latest
// grid against the one before, and the overall picture.

import "server-only"
import { all } from "./db"
import type { ScanRow } from "./scans"
import { ENGINES, asEngine, improvement, parseGrid, type Engine } from "./grid"

export interface KeywordRow {
  keyword: string
  engine: Engine
  latest: ScanRow
  previous: ScanRow | null
  grid: number[][]
  solvChange: number | null
  atrpChange: number | null
  history: ScanRow[]
}

export async function keywordRows(businessId: string): Promise<KeywordRow[]> {
  const scans = await all<ScanRow>(
    "SELECT * FROM scans WHERE business_id = ? AND status = 'complete' ORDER BY completed_at",
    businessId,
  )
  // One row per keyword on each map: Apple and Bing rank differently from
  // Google, so their scans are never compared with Google's.
  const byKeyword = new Map<string, ScanRow[]>()
  for (const s of scans) {
    const k = `${asEngine(s.engine)}:${s.keyword.toLowerCase()}`
    byKeyword.set(k, [...(byKeyword.get(k) ?? []), s])
  }
  const rows: KeywordRow[] = []
  for (const history of byKeyword.values()) {
    const latest = history[history.length - 1]
    const previous = history.length > 1 ? history[history.length - 2] : null
    rows.push({
      keyword: latest.keyword,
      engine: asEngine(latest.engine),
      latest,
      previous,
      grid: parseGrid(latest.grid),
      solvChange: previous ? improvement("solv", previous.solv, latest.solv) : null,
      atrpChange: previous ? improvement("atrp", previous.atrp, latest.atrp) : null,
      history,
    })
  }
  return rows.sort(
    (a, b) =>
      ENGINES.indexOf(a.engine) - ENGINES.indexOf(b.engine) ||
      (b.latest.solv ?? -1) - (a.latest.solv ?? -1) ||
      a.keyword.localeCompare(b.keyword),
  )
}

/** The engines that have rows, in ENGINES order. */
export function enginesIn(rows: KeywordRow[]): Engine[] {
  return ENGINES.filter((e) => rows.some((r) => r.engine === e))
}

/** Mean of a figure across keywords, skipping ones without it. */
export function mean(rows: KeywordRow[], pick: (r: KeywordRow) => number | null): number | null {
  const vals = rows.map(pick).filter((v): v is number => typeof v === "number")
  return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null
}

export function fmt(v: number | null, suffix = ""): string {
  return v === null || v === undefined ? "–" : `${v}${suffix}`
}

export function fmtDate(at: string | null): string {
  return at ? new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "–"
}
