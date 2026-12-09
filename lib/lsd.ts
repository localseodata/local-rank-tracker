// The Local SEO Data API client: plain fetch, one key from LSD_API_KEY.

import "server-only"

const BASE = process.env.LSD_API_BASE || "https://api.localseodata.com"

export class LsdError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message)
  }
}

export function apiKey(): string | undefined {
  return process.env.LSD_API_KEY?.trim() || undefined
}

interface Envelope<T> {
  status: string
  credits_used?: number
  credits_remaining?: number
  data: T
  error?: { code?: string; message?: string }
}

export async function lsd<T>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<Envelope<T>> {
  const key = apiKey()
  if (!key) throw new LsdError("LSD_API_KEY is not set.", 401, "missing_key")
  const res = await fetch(BASE + path, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "User-Agent": "local-rank-tracker",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  })
  const text = await res.text()
  let json: Envelope<T> | undefined
  try {
    json = JSON.parse(text) as Envelope<T>
  } catch {
    // Not JSON: reported below.
  }
  if (!res.ok || !json || json.status === "error") {
    const err = json?.error
    throw new LsdError(err?.message || `Local SEO Data returned ${res.status}`, res.status, err?.code)
  }
  return json
}

// ─── Typed calls ────────────────────────────────────────────────────────────

export interface Profile {
  matched: boolean
  name?: string
  address?: string
  phone?: string
  website?: string
  rating?: number
  reviews_count?: number
  categories?: string[]
  place_id?: string
  cid?: string
  suggestions?: { name: string; address?: string; place_id?: string; rating?: number; reviews_count?: number; categories?: string[] }[] | null
}

/** 5 credits. Finds the Google listing, so scans track the exact business. */
export async function businessProfile(params: { business_name: string; location: string; place_id?: string }) {
  return lsd<Profile>("POST", "/v1/business/profile", params)
}

export interface GeogridSubmit {
  job_id?: string
  status: string
  poll_url?: string
}

export interface GeogridResult {
  job_id?: string
  status: "pending" | "running" | "complete" | "failed" | string
  error?: string
  average_rank?: number | null
  atrp?: number
  solv?: number
  found_in?: number
  total_points?: number
  failed_points?: number
  grid?: number[][]
  center?: { lat: number; lng: number }
  credits_refunded?: number
}

/** 2 credits a point on Google and 3 on Apple and Bing, charged at submit;
 *  failed points are refunded. */
export async function geogridScan(params: {
  keyword: string
  /** google (the default), apple or bing. */
  engine?: "google" | "apple" | "bing"
  place_id?: string
  business?: string
  /** Use location for the first scan, then the centre it returned, so every
   *  later scan covers exactly the same points. */
  location?: string
  center?: { lat: number; lng: number }
  grid_size: string
  radius_miles: number
}) {
  return lsd<GeogridSubmit & GeogridResult>("POST", "/v1/geogrid/scan", params)
}

/** Free. */
export async function geogridStatus(jobId: string) {
  return lsd<GeogridResult>("GET", `/v1/geogrid/status/${encodeURIComponent(jobId)}`)
}

export interface CitationResult {
  status?: string
  job_id?: string
  error?: string
  consistency_score?: number | null
  directories_checked?: number
  found?: number
  consistent?: number
  inconsistent?: number
  unverified?: number
  not_found?: number
  credits_charged?: number
  details?: Record<string, unknown>[]
}

/** About 58 credits at most: 2.5 per directory checked. Answers within
 *  wait_seconds or hands back a job to collect. */
export async function citationAudit(params: {
  business_name: string
  address: string
  phone: string
  website?: string
  wait_seconds: number
}) {
  return lsd<CitationResult>("POST", "/v1/audit/citation", params)
}

/** Free. */
export async function citationStatus(jobId: string) {
  return lsd<CitationResult>("GET", `/v1/audit/citation/status/${encodeURIComponent(jobId)}`)
}

export interface ReviewsResult {
  average_rating?: number | null
  total_reviews?: number | null
  reviews?: Record<string, unknown>[]
}

/** 1 credit per 10 reviews. */
export async function googleReviews(params: { business_name: string; location: string; place_id?: string; limit: number }) {
  return lsd<ReviewsResult>("POST", "/v1/reviews/google", { ...params, sort: "newest" })
}

export async function balance(): Promise<number | null> {
  try {
    const res = await lsd<unknown>("GET", "/v1/account/balance")
    return typeof res.credits_remaining === "number" ? res.credits_remaining : null
  } catch {
    return null
  }
}
