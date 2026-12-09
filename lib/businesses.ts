import "server-only"
import { all, newId, now, one, run } from "./db"
import { normalizeDomain, parseEngines, type Engine } from "./grid"

export interface Business {
  id: string
  name: string
  location: string
  address: string | null
  phone: string | null
  website: string | null
  domain: string | null
  place_id: string | null
  cid: string | null
  category: string | null
  rating: number | null
  reviews_count: number | null
  grid_size: string
  radius_miles: number
  /** The maps scanned, e.g. "google,apple". Read with enginesOf. */
  engines: string
  center_lat: number | null
  center_lng: number | null
  /** The weekly Google scan's monitor. */
  rank_monitor_id: string | null
  apple_monitor_id: string | null
  bing_monitor_id: string | null
  review_monitor_id: string | null
  report_token: string
  created_at: string
}

export interface Keyword {
  id: string
  keyword: string
}

export async function listBusinesses(): Promise<Business[]> {
  return all<Business>("SELECT * FROM businesses ORDER BY created_at DESC")
}

export async function getBusiness(id: string): Promise<Business | undefined> {
  return one<Business>("SELECT * FROM businesses WHERE id = ?", id)
}

export async function businessByReportToken(token: string): Promise<Business | undefined> {
  return one<Business>("SELECT * FROM businesses WHERE report_token = ?", token)
}

export interface NewBusiness {
  name: string
  location: string
  address?: string | null
  phone?: string | null
  website?: string | null
  place_id?: string | null
  cid?: string | null
  category?: string | null
  rating?: number | null
  reviews_count?: number | null
}

export async function createBusiness(input: NewBusiness): Promise<string> {
  const id = newId("biz")
  const website = input.website?.trim() || null
  await run(
    `INSERT INTO businesses (id, name, location, address, phone, website, domain, place_id, cid, category, rating, reviews_count, report_token, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    input.name.trim(),
    input.location.trim(),
    input.address ?? null,
    input.phone ?? null,
    website,
    website ? normalizeDomain(website) : null,
    input.place_id ?? null,
    input.cid ?? null,
    input.category ?? null,
    input.rating ?? null,
    input.reviews_count ?? null,
    newId("r").slice(2) + newId("r").slice(2),
    now(),
  )
  return id
}

export async function deleteBusiness(id: string): Promise<void> {
  for (const table of ["scans", "keywords", "citation_audits", "review_snapshots", "review_events"]) {
    await run(`DELETE FROM ${table} WHERE business_id = ?`, id)
  }
  await run("DELETE FROM settings WHERE key LIKE ?", `%:${id}`)
  await run("DELETE FROM businesses WHERE id = ?", id)
}

export async function keywordsFor(id: string): Promise<Keyword[]> {
  return all<Keyword>("SELECT id, keyword FROM keywords WHERE business_id = ? ORDER BY created_at", id)
}

export const MAX_KEYWORDS = 50

export async function addKeywords(businessId: string, texts: string[]): Promise<number> {
  const existing = new Set((await keywordsFor(businessId)).map((k) => k.keyword.toLowerCase()))
  let added = 0
  for (const raw of texts) {
    const keyword = raw.trim().replace(/\s+/g, " ").slice(0, 120)
    if (!keyword || existing.has(keyword.toLowerCase())) continue
    if (existing.size >= MAX_KEYWORDS) break
    await run("INSERT INTO keywords (id, business_id, keyword, created_at) VALUES (?, ?, ?, ?)", newId("kw"), businessId, keyword, now())
    existing.add(keyword.toLowerCase())
    added++
  }
  return added
}

/** Where a grid is centred. Once a scan has found the business's coordinates
 *  they are used for every scan after it, so the points never move; before
 *  that, the street address, or the city. */
export function gridCenter(
  b: Pick<Business, "address" | "location" | "center_lat" | "center_lng">,
): { center: { lat: number; lng: number } } | { location: string } {
  if (b.center_lat !== null && b.center_lng !== null) return { center: { lat: b.center_lat, lng: b.center_lng } }
  return { location: b.address || b.location }
}

export function enginesOf(b: Business): Engine[] {
  return parseEngines(b.engines)
}

/** The column holding each engine's weekly-scan monitor. */
export const MONITOR_COLUMN: Record<Engine, "rank_monitor_id" | "apple_monitor_id" | "bing_monitor_id"> = {
  google: "rank_monitor_id",
  apple: "apple_monitor_id",
  bing: "bing_monitor_id",
}

export function rankMonitors(b: Business): { engine: Engine; id: string }[] {
  return (Object.keys(MONITOR_COLUMN) as Engine[])
    .map((engine) => ({ engine, id: b[MONITOR_COLUMN[engine]] }))
    .filter((m): m is { engine: Engine; id: string } => !!m.id)
}
