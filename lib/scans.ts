// Geogrid scans: one per keyword on each map, submitted to /v1/geogrid/scan and collected
// from /v1/geogrid/status. A page that is open drives them forward a step at a
// time, so nothing has to run in the background on the host.

import "server-only"
import { all, newId, now, one, run } from "./db"
import { geogridScan, geogridStatus, LsdError, type GeogridResult } from "./lsd"
import { enginesOf, gridCenter, keywordsFor, type Business } from "./businesses"
import { asEngine, parseGrid, scanCredits, scoreGrid, type Engine } from "./grid"

export interface ScanRow {
  id: string
  business_id: string
  keyword_id: string | null
  keyword: string
  engine: Engine
  grid_size: string
  radius_miles: number
  center_lat: number | null
  center_lng: number | null
  job_id: string | null
  status: "queued" | "running" | "complete" | "failed"
  error: string | null
  arp: number | null
  atrp: number | null
  solv: number | null
  found_in: number | null
  total_points: number | null
  grid: string | null
  credits: number
  source: string
  created_at: string
  completed_at: string | null
}

/** Queue one scan per keyword on each of the business's maps. They are
 *  submitted by advanceScans. */
export async function queueScans(b: Business, keywordIds?: string[]): Promise<number> {
  const keywords = (await keywordsFor(b.id)).filter((k) => !keywordIds || keywordIds.includes(k.id))
  const engines = enginesOf(b)
  for (const k of keywords) {
    for (const engine of engines) {
      await run(
        `INSERT INTO scans (id, business_id, keyword_id, keyword, engine, grid_size, radius_miles, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'queued', ?)`,
        newId("scan"),
        b.id,
        k.id,
        k.keyword,
        engine,
        b.grid_size,
        b.radius_miles,
        now(),
      )
    }
  }
  return keywords.length * engines.length
}

/** The scan request for a business on one map. A Google Place ID matches
 *  exactly on Google and means nothing on Apple or Bing, which match the name. */
export function scanTarget(b: Pick<Business, "name" | "place_id">, engine: Engine) {
  if (engine === "google") return b.place_id ? { place_id: b.place_id } : { business: b.name }
  return { engine, business: b.name }
}

async function finish(b: Business, id: string, r: GeogridResult, charged: number) {
  const grid = parseGrid(r.grid)
  const fallback = scoreGrid(grid)
  const center = r.center && Number.isFinite(r.center.lat) && Number.isFinite(r.center.lng) ? r.center : null
  // The first scan's centre becomes the business's, so later scans and the
  // weekly monitor cover exactly the same points.
  if (center && (b.center_lat === null || b.center_lng === null)) {
    await run("UPDATE businesses SET center_lat = ?, center_lng = ? WHERE id = ? AND center_lat IS NULL", center.lat, center.lng, b.id)
    b.center_lat = center.lat
    b.center_lng = center.lng
  }
  await run(
    `UPDATE scans SET status = 'complete', center_lat = ?, center_lng = ?, arp = ?, atrp = ?, solv = ?, found_in = ?, total_points = ?, grid = ?, credits = ?, completed_at = ?
     WHERE id = ?`,
    center?.lat ?? null,
    center?.lng ?? null,
    (r.found_in ?? fallback.found_in) > 0 ? (r.average_rank ?? fallback.arp) : null,
    r.atrp ?? fallback.atrp,
    r.solv ?? fallback.solv,
    r.found_in ?? fallback.found_in,
    r.total_points ?? fallback.total_points,
    JSON.stringify(grid),
    Math.max(0, charged - (r.credits_refunded ?? 0)),
    now(),
    id,
  )
}

async function fail(id: string, message: string) {
  await run("UPDATE scans SET status = 'failed', error = ?, completed_at = ? WHERE id = ?", message.slice(0, 500), now(), id)
}

/** Submit a few queued scans and collect finished ones. Returns what is left. */
export async function advanceScans(b: Business): Promise<{ running: number; queued: number; done: number; error?: string }> {
  const open = await all<ScanRow>(
    "SELECT * FROM scans WHERE business_id = ? AND status IN ('queued', 'running') ORDER BY created_at",
    b.id,
  )
  let error: string | undefined

  // Collect first: polling is free.
  for (const s of open.filter((s) => s.status === "running" && s.job_id)) {
    try {
      const res = await geogridStatus(s.job_id!)
      if (res.data.status === "complete") await finish(b, s.id, res.data, s.credits)
      else if (res.data.status === "failed") await fail(s.id, res.data.error || "The scan failed. Its credits were refunded.")
    } catch (err) {
      if (err instanceof LsdError && err.status === 404) await fail(s.id, "The scan could not be found on Local SEO Data.")
    }
  }

  // Then submit up to five at a time, so a long keyword list doesn't hit rate limits.
  for (const s of open.filter((s) => s.status === "queued").slice(0, 5)) {
    try {
      const engine = asEngine(s.engine)
      const res = await geogridScan({
        keyword: s.keyword,
        ...scanTarget(b, engine),
        ...gridCenter(b),
        grid_size: s.grid_size,
        radius_miles: s.radius_miles,
      })
      const charged = res.credits_used ?? scanCredits(s.grid_size, engine)
      if (res.data.status === "complete") {
        await finish(b, s.id, res.data, charged)
      } else if (res.data.job_id) {
        await run("UPDATE scans SET status = 'running', job_id = ?, credits = ? WHERE id = ?", res.data.job_id, charged, s.id)
      } else {
        await fail(s.id, "Local SEO Data didn't return a job for this scan.")
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Couldn't reach Local SEO Data."
      // Out of credits stops the rest too: no point submitting them one by one.
      if (err instanceof LsdError && err.status === 402) {
        for (const q of open.filter((q) => q.status === "queued")) await fail(q.id, message)
        error = message
        break
      }
      await fail(s.id, message)
    }
  }

  const left = await all<{ status: string }>(
    "SELECT status FROM scans WHERE business_id = ? AND status IN ('queued', 'running')",
    b.id,
  )
  return {
    running: left.filter((s) => s.status === "running").length,
    queued: left.filter((s) => s.status === "queued").length,
    done: open.length - left.length,
    error,
  }
}

export async function openScanCount(businessId: string): Promise<number> {
  return (await all("SELECT id FROM scans WHERE business_id = ? AND status IN ('queued', 'running')", businessId)).length
}

/** The newest finished scan of each keyword on each map. */
export async function latestScans(businessId: string): Promise<ScanRow[]> {
  const rows = await all<ScanRow>(
    "SELECT * FROM scans WHERE business_id = ? AND status = 'complete' ORDER BY completed_at DESC",
    businessId,
  )
  const seen = new Set<string>()
  return rows.filter((r) => {
    const key = `${asEngine(r.engine)}:${r.keyword.toLowerCase()}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** Finished scans of one keyword on every map, oldest first, for the trend. */
export async function keywordHistory(businessId: string, keyword: string): Promise<ScanRow[]> {
  const rows = await all<ScanRow>(
    "SELECT * FROM scans WHERE business_id = ? AND status = 'complete' ORDER BY completed_at",
    businessId,
  )
  return rows.filter((r) => r.keyword.toLowerCase() === keyword.toLowerCase())
}

export async function recentFailures(businessId: string): Promise<ScanRow[]> {
  return all<ScanRow>(
    "SELECT * FROM scans WHERE business_id = ? AND status = 'failed' ORDER BY completed_at DESC LIMIT 5",
    businessId,
  )
}

export async function getScan(id: string): Promise<ScanRow | undefined> {
  return one<ScanRow>("SELECT * FROM scans WHERE id = ?", id)
}

/** Every finished scan, newest first, for the CSV export. */
export async function allScans(businessId: string): Promise<ScanRow[]> {
  return all<ScanRow>(
    "SELECT * FROM scans WHERE business_id = ? AND status = 'complete' ORDER BY completed_at DESC",
    businessId,
  )
}
