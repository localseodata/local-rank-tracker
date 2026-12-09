// Weekly geogrid scans and daily review checks, run by Local SEO Data
// monitors so there is nothing to schedule on the host. The monitors send the
// alerts (email, Slack, webhook); the tracker copies each finished run into
// its own history when a page that needs it is opened.

import "server-only"
import { getSetting, one, run, setSetting } from "./db"
import { lsd, LsdError } from "./lsd"
import { MONITOR_COLUMN, enginesOf, gridCenter, keywordsFor, rankMonitors, type Business } from "./businesses"
import { ENGINES, ENGINE_SHORT, parseGrid, scanCredits, toReview, type Engine } from "./grid"
import { REVIEWS_READ, saveSnapshot, snapshotExists } from "./reviews"

export interface Alerts {
  email: boolean
  slack?: string
  webhook?: string
}

export interface TrackingOptions extends Alerts {
  rankings: boolean
  reviews: boolean
}

const TAG = "local-rank-tracker"

export async function trackingOptions(businessId: string): Promise<TrackingOptions | null> {
  const raw = await getSetting(`tracking:${businessId}`)
  return raw ? (JSON.parse(raw) as TrackingOptions) : null
}

function deliveries(a: Alerts): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = []
  if (a.email) out.push({ type: "email", mode: "immediate" })
  if (a.slack) out.push({ type: "slack", url: a.slack })
  if (a.webhook) out.push({ type: "webhook", url: a.webhook })
  return out
}

function target(b: Business) {
  return { name: b.name, ...(b.place_id && { place_id: b.place_id }), ...(b.domain && { domain: b.domain }) }
}

async function stop(id: string | null): Promise<void> {
  if (!id) return
  try {
    await lsd("DELETE", `/v1/monitors/${id}`)
  } catch {
    // Already gone on the account: nothing left to stop.
  }
}

/** Create, update or stop the monitors to match the options: one weekly
 *  geogrid monitor for each map the business is scanned on, and one daily
 *  review monitor. */
export async function saveTracking(b: Business, opts: TrackingOptions): Promise<void> {
  const keywords = await keywordsFor(b.id)
  const engines = enginesOf(b)

  if (opts.rankings && !keywords.length) throw new Error("Add at least one keyword first.")
  for (const engine of ENGINES) {
    const column = MONITOR_COLUMN[engine]
    const existing = b[column]
    if (opts.rankings && engines.includes(engine)) {
      const body = {
        name: `Rankings${engine === "google" ? "" : ` (${ENGINE_SHORT[engine]})`}: ${b.name}`.slice(0, 200),
        params: {
          ...gridCenter(b),
          grid_size: b.grid_size,
          radius_miles: b.radius_miles,
          ...(engine !== "google" && { engine }),
        },
        inputs: keywords.slice(0, 100).map((k) => ({ keyword: k.keyword })),
        target: target(b),
        rules: [{ event: "solv_changed" }, { event: "arp_changed" }],
        deliveries: deliveries(opts),
      }
      if (existing) {
        await lsd("PATCH", `/v1/monitors/${existing}`, body)
      } else {
        try {
          const res = await lsd<{ id: string }>("POST", "/v1/monitors", {
            ...body,
            endpoint: "/v1/geogrid/scan",
            schedule: { every: "week", day: "mon", hour_utc: 11 },
            tags: [TAG],
          })
          await run(`UPDATE businesses SET ${column} = ? WHERE id = ?`, res.data.id, b.id)
        } catch (err) {
          if (engine !== "google" && err instanceof LsdError && err.status === 400 && /engine/i.test(err.message)) {
            throw new Error(`Your Local SEO Data account can't scan ${ENGINE_SHORT[engine]} yet. Google tracking was saved.`)
          }
          throw err
        }
      }
    } else if (existing) {
      await stop(existing)
      await run(`UPDATE businesses SET ${column} = NULL WHERE id = ?`, b.id)
    }
  }

  if (opts.reviews) {
    const body = {
      name: `Reviews: ${b.name}`.slice(0, 200),
      params: { location: b.location, limit: REVIEWS_READ },
      inputs: [{}],
      target: target(b),
      rules: [{ event: "new_review" }, { event: "negative_review" }, { event: "rating_changed" }],
      deliveries: deliveries(opts),
    }
    if (b.review_monitor_id) {
      await lsd("PATCH", `/v1/monitors/${b.review_monitor_id}`, body)
    } else {
      try {
        const res = await lsd<{ id: string }>("POST", "/v1/monitors", {
          ...body,
          endpoint: "/v1/reviews/google",
          schedule: { every: "day", hour_utc: 13 },
          tags: [TAG],
        })
        await run("UPDATE businesses SET review_monitor_id = ? WHERE id = ?", res.data.id, b.id)
      } catch (err) {
        if (err instanceof LsdError && err.status === 400 && /endpoint/i.test(err.message)) {
          throw new Error("Your Local SEO Data account can't monitor reviews yet. Rankings tracking was saved.")
        }
        throw err
      }
    }
  } else {
    await stop(b.review_monitor_id)
    await run("UPDATE businesses SET review_monitor_id = NULL WHERE id = ?", b.id)
  }

  await setSetting(`tracking:${b.id}`, JSON.stringify(opts))
}

export async function stopTracking(b: Business): Promise<void> {
  for (const m of rankMonitors(b)) await stop(m.id)
  await stop(b.review_monitor_id)
  await run(
    "UPDATE businesses SET rank_monitor_id = NULL, apple_monitor_id = NULL, bing_monitor_id = NULL, review_monitor_id = NULL WHERE id = ?",
    b.id,
  )
}

// ─── Copying finished runs in ───────────────────────────────────────────────

interface MonitorRun {
  id: string
  status: string
  credits_used: number | null
  completed_at: string | null
  started_at: string | null
}

interface Observation {
  input_key: string
  input: { keyword?: string } | null
  observed_at: string
  metrics: Record<string, unknown> | null
  credits_used?: number | null
}

interface MonitorEvent {
  id: string
  type: string
  severity: string
  before: unknown
  after: unknown
  created_at: string
}

async function finishedRuns(monitorId: string): Promise<MonitorRun[]> {
  try {
    const res = await lsd<{ runs: MonitorRun[] }>("GET", `/v1/monitors/${monitorId}/runs?limit=20`)
    return res.data.runs.filter((r) => r.status === "complete" || r.status === "partial")
  } catch {
    return []
  }
}

async function runDetail(monitorId: string, runId: string) {
  try {
    return (await lsd<{ observations: Observation[]; events: MonitorEvent[] }>("GET", `/v1/monitors/${monitorId}/runs/${runId}`)).data
  } catch {
    return null
  }
}

/** Copy weekly geogrid scans into the scan history. Polling the monitors is free. */
export async function syncRankings(b: Business): Promise<number> {
  let imported = 0
  for (const m of rankMonitors(b)) imported += await syncMonitor(b, m.engine, m.id)
  return imported
}

async function syncMonitor(b: Business, engine: Engine, monitorId: string): Promise<number> {
  let imported = 0
  for (const r of await finishedRuns(monitorId)) {
    // A run is done once every observation is in; skip it after that.
    if (await one("SELECT key FROM settings WHERE key = ?", `synced:${r.id}`)) continue
    const detail = await runDetail(monitorId, r.id)
    if (!detail) continue
    let pending = false
    for (const o of detail.observations) {
      const m = o.metrics
      const keyword = o.input?.keyword
      if (!keyword) continue
      if (!m || typeof m.solv !== "number") {
        pending = true
        continue
      }
      const id = `wk_${r.id}_${o.input_key}`
      if (await one("SELECT id FROM scans WHERE id = ?", id)) continue
      const kw = await one<{ id: string }>("SELECT id FROM keywords WHERE business_id = ? AND keyword = ?", b.id, keyword)
      await run(
        `INSERT INTO scans (id, business_id, keyword_id, keyword, engine, grid_size, radius_miles, center_lat, center_lng, status, arp, atrp, solv, found_in, total_points, grid, credits, source, created_at, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'complete', ?, ?, ?, ?, ?, ?, ?, 'weekly', ?, ?)`,
        id,
        b.id,
        kw?.id ?? null,
        keyword,
        engine,
        b.grid_size,
        b.radius_miles,
        b.center_lat,
        b.center_lng,
        typeof m.average_rank === "number" ? m.average_rank : null,
        typeof m.atrp === "number" ? m.atrp : null,
        m.solv,
        typeof m.found_in === "number" ? m.found_in : 0,
        typeof m.total_points === "number" ? m.total_points : null,
        JSON.stringify(parseGrid(m.grid)),
        o.credits_used ?? scanCredits(b.grid_size, engine),
        o.observed_at,
        o.observed_at,
      )
      imported++
    }
    // The first geogrid observations can still be out when the run is listed.
    if (!pending) await setSetting(`synced:${r.id}`, "1")
  }
  return imported
}

/** Copy daily review checks: a snapshot per run and the alerts it raised. */
export async function syncReviews(b: Business): Promise<number> {
  if (!b.review_monitor_id) return 0
  let imported = 0
  for (const r of await finishedRuns(b.review_monitor_id)) {
    const id = `wk_${r.id}`
    if (await snapshotExists(id)) continue
    const detail = await runDetail(b.review_monitor_id, r.id)
    if (!detail) continue
    const m = detail.observations.find((o) => o.metrics?.kind === "reviews")?.metrics
    if (!m) continue
    await saveSnapshot(b.id, {
      id,
      average_rating: typeof m.average_rating === "number" ? m.average_rating : null,
      total_reviews: typeof m.total_reviews === "number" ? m.total_reviews : null,
      reviews: Array.isArray(m.recent) ? (m.recent as Record<string, unknown>[]).map(toReview) : [],
      source: "daily",
      at: r.completed_at ?? r.started_at ?? undefined,
    })
    for (const e of detail.events) {
      if (await one("SELECT id FROM review_events WHERE id = ?", e.id)) continue
      await run(
        "INSERT INTO review_events (id, business_id, type, severity, payload, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        e.id,
        b.id,
        e.type,
        e.severity,
        JSON.stringify({ before: e.before, after: e.after }),
        e.created_at,
      )
    }
    imported++
  }
  return imported
}
