// Google reviews: a snapshot of the newest reviews, read on demand from
// /v1/reviews/google or copied in from the daily review monitor.

import "server-only"
import { all, newId, now, one, run } from "./db"
import { googleReviews } from "./lsd"
import type { Business } from "./businesses"
import { toReview, type Review } from "./grid"

export interface Snapshot {
  id: string
  average_rating: number | null
  total_reviews: number | null
  reviews: Review[]
  source: string
  created_at: string
}

/** 20 newest reviews: 2 credits. */
export const REVIEWS_READ = 20

export async function saveSnapshot(
  businessId: string,
  s: { average_rating: number | null; total_reviews: number | null; reviews: Review[]; source: string; at?: string; id?: string },
): Promise<void> {
  await run(
    "INSERT INTO review_snapshots (id, business_id, average_rating, total_reviews, reviews, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    s.id ?? newId("rev"),
    businessId,
    s.average_rating,
    s.total_reviews,
    JSON.stringify(s.reviews),
    s.source,
    s.at ?? now(),
  )
  if (s.average_rating !== null || s.total_reviews !== null) {
    await run(
      "UPDATE businesses SET rating = COALESCE(?, rating), reviews_count = COALESCE(?, reviews_count) WHERE id = ?",
      s.average_rating,
      s.total_reviews,
      businessId,
    )
  }
}

export async function refreshReviews(b: Business): Promise<void> {
  const res = await googleReviews({
    business_name: b.name,
    location: b.location,
    ...(b.place_id && { place_id: b.place_id }),
    limit: REVIEWS_READ,
  })
  await saveSnapshot(b.id, {
    average_rating: res.data.average_rating ?? null,
    total_reviews: res.data.total_reviews ?? null,
    reviews: (res.data.reviews ?? []).map(toReview),
    source: "manual",
  })
}

function parse(row: Record<string, unknown>): Snapshot {
  return { ...(row as unknown as Snapshot), reviews: JSON.parse(String(row.reviews)) as Review[] }
}

export async function latestSnapshot(businessId: string): Promise<Snapshot | undefined> {
  const row = await one("SELECT * FROM review_snapshots WHERE business_id = ? ORDER BY created_at DESC LIMIT 1", businessId)
  return row ? parse(row) : undefined
}

export async function snapshotExists(id: string): Promise<boolean> {
  return !!(await one("SELECT id FROM review_snapshots WHERE id = ?", id))
}

/** Rating and count over time, oldest first. */
export async function ratingHistory(businessId: string): Promise<{ at: string; rating: number | null; total: number | null }[]> {
  const rows = await all<{ created_at: string; average_rating: number | null; total_reviews: number | null }>(
    "SELECT created_at, average_rating, total_reviews FROM review_snapshots WHERE business_id = ? ORDER BY created_at",
    businessId,
  )
  return rows.map((r) => ({ at: r.created_at, rating: r.average_rating, total: r.total_reviews }))
}

export interface ReviewEvent {
  id: string
  type: string
  severity: string
  payload: Record<string, unknown>
  created_at: string
}

export async function reviewEvents(businessId: string, limit = 20): Promise<ReviewEvent[]> {
  const rows = await all<{ id: string; type: string; severity: string; payload: string; created_at: string }>(
    "SELECT * FROM review_events WHERE business_id = ? ORDER BY created_at DESC LIMIT ?",
    businessId,
    limit,
  )
  return rows.map((r) => ({ ...r, payload: JSON.parse(r.payload) as Record<string, unknown> }))
}
