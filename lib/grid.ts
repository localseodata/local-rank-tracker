// Pure helpers for geogrid results, costs and reviews. No server imports, so
// the tests in tests/ can load this file directly.

export const GRID_SIZES = ["3x3", "5x5", "7x7", "9x9"] as const
export type GridSize = (typeof GRID_SIZES)[number]

/** The maps a grid can be scanned on. Every grid size here is within the
 *  11x11 the API allows on Apple and Bing. */
export const ENGINES = ["google", "apple", "bing"] as const
export type Engine = (typeof ENGINES)[number]

export const ENGINE_LABELS: Record<Engine, string> = {
  google: "Google Maps",
  apple: "Apple Maps",
  bing: "Bing Maps",
}

export const ENGINE_SHORT: Record<Engine, string> = { google: "Google", apple: "Apple", bing: "Bing" }

export function isEngine(v: unknown): v is Engine {
  return (ENGINES as readonly unknown[]).includes(v)
}

/** A stored engine, with anything unknown read as Google. */
export function asEngine(v: unknown): Engine {
  return isEngine(v) ? v : "google"
}

/** The engines a business scans, stored as "google,apple". Never empty, and
 *  always in ENGINES order. */
export function parseEngines(v: unknown): Engine[] {
  const set = new Set(String(v ?? "").split(",").map((s) => s.trim()))
  const engines = ENGINES.filter((e) => set.has(e))
  return engines.length ? engines : ["google"]
}

/** The API's price per grid point: 2 credits on Google, 3 on Apple and Bing. */
export const CREDITS_PER_POINT = 2
export const PLATFORM_CREDITS_PER_POINT = 3

export function creditsPerPoint(engine: Engine = "google"): number {
  return engine === "google" ? CREDITS_PER_POINT : PLATFORM_CREDITS_PER_POINT
}

export function isGridSize(v: string): v is GridSize {
  return (GRID_SIZES as readonly string[]).includes(v)
}

export function pointsIn(size: string): number {
  const n = Number(size.split("x")[0])
  return Number.isFinite(n) && n > 0 ? n * n : 25
}

export function scanCredits(size: string, engine: Engine = "google"): number {
  return pointsIn(size) * creditsPerPoint(engine)
}

/** One scan per keyword on each engine. */
export function estimateCredits(keywords: number, size: string, engines: Engine[] = ["google"]): number {
  return keywords * engines.reduce((sum, e) => sum + scanCredits(size, e), 0)
}

export interface GridScores {
  arp: number | null
  atrp: number | null
  solv: number | null
  found_in: number
  total_points: number
}

/** Not found counts as 21 in ATRP, the convention the API uses. */
export const NOT_FOUND_RANK = 21

/** Scores from a raw rank matrix, where 0 means not in the top 20. Used when a
 *  result carries a grid but not its scores. */
export function scoreGrid(grid: number[][]): GridScores {
  const cells = grid.flat().filter((v) => typeof v === "number" && Number.isFinite(v))
  if (!cells.length) return { arp: null, atrp: null, solv: null, found_in: 0, total_points: 0 }
  const found = cells.filter((v) => v > 0)
  const arp = found.length ? round1(found.reduce((a, b) => a + b, 0) / found.length) : null
  const atrp = round1(cells.reduce((a, v) => a + (v > 0 ? v : NOT_FOUND_RANK), 0) / cells.length)
  const solv = round1((cells.filter((v) => v > 0 && v <= 3).length / cells.length) * 100)
  return { arp, atrp, solv, found_in: found.length, total_points: cells.length }
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

export type RankBand = "top3" | "top10" | "top20" | "none"

export function rankBand(rank: number): RankBand {
  if (!rank || rank <= 0) return "none"
  if (rank <= 3) return "top3"
  if (rank <= 10) return "top10"
  return "top20"
}

/** Cell colours: green in the map pack, amber on page one of Maps, red below,
 *  grey where the business was not in the top 20. */
export const BAND_COLOR: Record<RankBand, string> = {
  top3: "#16a34a",
  top10: "#f59e0b",
  top20: "#ef4444",
  none: "#94a3b8",
}

export function rankLabel(rank: number): string {
  return rank > 0 ? String(rank) : "20+"
}

export function parseGrid(raw: unknown): number[][] {
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(raw)) return []
  return raw.map((row) => (Array.isArray(row) ? row.map((v) => (typeof v === "number" ? v : 0)) : []))
}

/** Change between two scans of the same keyword, signed so positive is better:
 *  SoLV going up is good, ARP and ATRP going down is good. */
export function improvement(metric: "solv" | "arp" | "atrp", before: number | null, after: number | null): number | null {
  if (before === null || after === null) return null
  const d = metric === "solv" ? after - before : before - after
  return round1(d)
}

export function normalizeDomain(url: string): string {
  return url
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split(/[/?#]/)[0]
}

// ─── Reviews ────────────────────────────────────────────────────────────────

export interface Review {
  key: string
  rating: number
  date: string
  author: string
  text: string
  replied: boolean
}

/** Same identity the API's review monitor uses: the reviewer's profile URL
 *  when there is one, otherwise name and date. */
export function reviewKey(r: { author_url?: unknown; author_name?: unknown; date?: unknown }): string {
  if (typeof r.author_url === "string" && r.author_url) return r.author_url
  return `${typeof r.author_name === "string" ? r.author_name : ""}|${typeof r.date === "string" ? r.date : ""}`
}

export function toReview(r: Record<string, unknown>): Review {
  return {
    key: reviewKey(r),
    rating: typeof r.rating === "number" ? r.rating : 0,
    date: typeof r.date === "string" ? r.date : "",
    author: typeof r.author_name === "string" ? r.author_name : typeof r.author === "string" ? r.author : "",
    text: typeof r.text === "string" ? r.text : "",
    replied: typeof r.replied === "boolean" ? r.replied : typeof r.owner_reply === "string" && r.owner_reply.length > 0,
  }
}

export interface ReviewSummary {
  count: number
  average: number | null
  negative: number
  unreplied: number
  unrepliedNegative: number
  distribution: Record<1 | 2 | 3 | 4 | 5, number>
}

export function summarizeReviews(reviews: Review[], negativeAtOrBelow = 3): ReviewSummary {
  const distribution: ReviewSummary["distribution"] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  let sum = 0
  let rated = 0
  for (const r of reviews) {
    const star = Math.round(r.rating) as 1 | 2 | 3 | 4 | 5
    if (star >= 1 && star <= 5) {
      distribution[star]++
      sum += r.rating
      rated++
    }
  }
  const negative = reviews.filter((r) => r.rating > 0 && r.rating <= negativeAtOrBelow)
  return {
    count: reviews.length,
    average: rated ? round1(sum / rated) : null,
    negative: negative.length,
    unreplied: reviews.filter((r) => !r.replied).length,
    unrepliedNegative: negative.filter((r) => !r.replied).length,
    distribution,
  }
}

/** Reviews in `current` above the newest one seen in `previous`. Mirrors the
 *  API's monitor: a review that slides into view because a newer one was
 *  removed is not new. */
export function newSince(previous: Review[], current: Review[]): Review[] {
  if (!previous.length) return []
  const seen = new Set(previous.map((r) => r.key))
  const first = current.findIndex((r) => seen.has(r.key))
  return first === -1 ? current : current.slice(0, first)
}

// ─── Citations ──────────────────────────────────────────────────────────────

export interface CitationRow {
  directory: string
  status: string
  name_match?: boolean | null
  address_match?: boolean | null
  phone_match?: boolean | null
  listing_url?: string | null
  listed_name?: string | null
  listed_address?: string | null
  listed_phone?: string | null
  stale?: boolean
}

const STATUS_ORDER = ["inconsistent", "not_found", "unverified", "consistent", "check_failed", "unsupported"]

/** Worst first: what to fix comes before what is fine. */
export function sortCitations(rows: CitationRow[]): CitationRow[] {
  const rank = (s: string) => {
    const i = STATUS_ORDER.indexOf(s)
    return i === -1 ? STATUS_ORDER.length : i
  }
  return [...rows].sort((a, b) => rank(a.status) - rank(b.status) || a.directory.localeCompare(b.directory))
}

const DIRECTORY_NAMES: Record<string, string> = {
  bbb: "BBB",
  yellowpages: "YellowPages",
  superpages: "Superpages",
  dexknows: "DexKnows",
  mapquest: "MapQuest",
  chamberofcommerce: "Chamber of Commerce",
  merchantcircle: "MerchantCircle",
  ezlocal: "EZlocal",
  citysquares: "CitySquares",
  showmelocal: "ShowMeLocal",
  homeadvisor: "HomeAdvisor",
  buildzoom: "BuildZoom",
  zocdoc: "Zocdoc",
  findlaw: "FindLaw",
  dealerrater: "DealerRater",
  opentable: "OpenTable",
  tripadvisor: "Tripadvisor",
}

export function directoryLabel(id: string): string {
  return DIRECTORY_NAMES[id] ?? id.charAt(0).toUpperCase() + id.slice(1)
}

/** What is wrong with one listing, in words. */
export function citationProblem(row: CitationRow): string | null {
  if (row.status === "not_found") return "Not listed"
  if (row.status !== "inconsistent") return null
  const wrong = [
    row.name_match === false && "name",
    row.address_match === false && "address",
    row.phone_match === false && "phone",
  ].filter(Boolean)
  const what = wrong.length ? `Wrong ${wrong.join(", ")}` : "Doesn't match"
  return row.stale ? `${what} (old details)` : what
}

// ─── Grid coordinates ───────────────────────────────────────────────────────

export interface LatLng {
  lat: number
  lng: number
}

/** The same points the API scans: a square grid centred on `center`,
 *  radiusMiles from the centre to the edge, row 0 at the north. Lets a grid
 *  that was stored without coordinates (weekly runs) be drawn on a map. */
export function gridPoints(center: LatLng, dim: number, radiusMiles: number): (LatLng & { row: number; col: number })[] {
  if (dim < 2) return [{ ...center, row: 0, col: 0 }]
  const latPerMile = 1 / 69.0
  const lngPerMile = 1 / (69.0 * Math.cos((center.lat * Math.PI) / 180))
  const latStep = (radiusMiles * latPerMile * 2) / (dim - 1)
  const lngStep = (radiusMiles * lngPerMile * 2) / (dim - 1)
  const startLat = center.lat + radiusMiles * latPerMile
  const startLng = center.lng - radiusMiles * lngPerMile
  const out: (LatLng & { row: number; col: number })[] = []
  for (let row = 0; row < dim; row++) {
    for (let col = 0; col < dim; col++) {
      out.push({
        row,
        col,
        lat: Math.round((startLat - row * latStep) * 1e6) / 1e6,
        lng: Math.round((startLng + col * lngStep) * 1e6) / 1e6,
      })
    }
  }
  return out
}

export interface MapPoint extends LatLng {
  rank: number
}

/** A stored grid joined to its coordinates, or null when the centre isn't known. */
export function mapPoints(grid: number[][], center: LatLng | null, radiusMiles: number): MapPoint[] | null {
  if (!center || !grid.length) return null
  const pts = gridPoints(center, grid.length, radiusMiles)
  return pts.map((p) => ({ lat: p.lat, lng: p.lng, rank: grid[p.row]?.[p.col] ?? 0 }))
}
