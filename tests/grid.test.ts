import { test } from "node:test"
import assert from "node:assert/strict"
import {
  citationProblem,
  creditsPerPoint,
  estimateCredits,
  gridPoints,
  parseEngines,
  improvement,
  mapPoints,
  newSince,
  normalizeDomain,
  parseGrid,
  pointsIn,
  rankBand,
  reviewKey,
  scoreGrid,
  sortCitations,
  summarizeReviews,
  toReview,
  type Review,
} from "../lib/grid.ts"
import { scansCsv } from "../lib/csv.ts"

test("costs follow the API's 2 credits a point", () => {
  assert.equal(pointsIn("5x5"), 25)
  assert.equal(pointsIn("9x9"), 81)
  assert.equal(estimateCredits(3, "5x5"), 150)
  assert.equal(estimateCredits(1, "3x3"), 18)
})

test("Apple and Bing cost 3 credits a point, and each map is its own scan", () => {
  assert.equal(creditsPerPoint("google"), 2)
  assert.equal(creditsPerPoint("apple"), 3)
  assert.equal(creditsPerPoint("bing"), 3)
  assert.equal(estimateCredits(1, "5x5", ["apple"]), 75)
  assert.equal(estimateCredits(2, "5x5", ["google", "apple", "bing"]), 400)
})

test("parseEngines keeps known maps in order and never returns none", () => {
  assert.deepEqual(parseEngines("bing,google"), ["google", "bing"])
  assert.deepEqual(parseEngines("apple, yahoo"), ["apple"])
  assert.deepEqual(parseEngines(""), ["google"])
  assert.deepEqual(parseEngines(null), ["google"])
})

test("scoreGrid matches the API's ARP, ATRP and SoLV", () => {
  const s = scoreGrid([
    [1, 2, 0],
    [4, 3, 12],
    [0, 0, 1],
  ])
  assert.equal(s.found_in, 6)
  assert.equal(s.total_points, 9)
  assert.equal(s.arp, 3.8) // (1+2+4+3+12+1)/6
  assert.equal(s.atrp, 9.6) // (23 + 3*21)/9 = 9.56
  assert.equal(s.solv, 44.4) // 4 of 9 in the top 3
  assert.deepEqual(scoreGrid([]), { arp: null, atrp: null, solv: null, found_in: 0, total_points: 0 })
})

test("rank bands", () => {
  assert.equal(rankBand(0), "none")
  assert.equal(rankBand(3), "top3")
  assert.equal(rankBand(4), "top10")
  assert.equal(rankBand(20), "top20")
})

test("gridPoints reproduces the API's grid: north row first, centre in the middle", () => {
  const c = { lat: 40, lng: -74 }
  const pts = gridPoints(c, 5, 3)
  assert.equal(pts.length, 25)
  const mid = pts[12]
  assert.equal(mid.row, 2)
  assert.equal(mid.col, 2)
  assert.ok(Math.abs(mid.lat - 40) < 1e-6 && Math.abs(mid.lng + 74) < 1e-6)
  assert.ok(pts[0].lat > pts[20].lat, "row 0 is north")
  assert.ok(pts[0].lng < pts[4].lng, "col 0 is west")
  // 3 miles to the edge: 3/69 degrees of latitude.
  assert.equal(pts[0].lat, Math.round((40 + 3 / 69) * 1e6) / 1e6)
})

test("mapPoints joins ranks to coordinates, or gives up without a centre", () => {
  const grid = [
    [1, 0, 2],
    [3, 4, 5],
    [6, 7, 8],
  ]
  assert.equal(mapPoints(grid, null, 3), null)
  const pts = mapPoints(grid, { lat: 10, lng: 10 }, 1)!
  assert.equal(pts.length, 9)
  assert.equal(pts[1].rank, 0)
  assert.equal(pts[4].rank, 4)
  assert.ok(Math.abs(pts[4].lat - 10) < 1e-6)
})

test("parseGrid tolerates junk", () => {
  assert.deepEqual(parseGrid("[[1,2],[0,3]]"), [
    [1, 2],
    [0, 3],
  ])
  assert.deepEqual(parseGrid("nope"), [])
  assert.deepEqual(parseGrid([[1, "x"]]), [[1, 0]])
})

test("improvement is signed so positive is better", () => {
  assert.equal(improvement("solv", 40, 52), 12)
  assert.equal(improvement("atrp", 8, 6.5), 1.5)
  assert.equal(improvement("arp", 3, 5), -2)
  assert.equal(improvement("solv", null, 5), null)
})

test("normalizeDomain", () => {
  assert.equal(normalizeDomain("https://www.Acme.com/contact?x=1"), "acme.com")
})

const r = (key: string, rating: number, replied = false): Review => ({ key, rating, date: "", author: key, text: "", replied })

test("reviews: summary counts negatives and unreplied", () => {
  const s = summarizeReviews([r("a", 5, true), r("b", 2), r("c", 3, true), r("d", 4)])
  assert.equal(s.average, 3.5)
  assert.equal(s.negative, 2)
  assert.equal(s.unreplied, 2)
  assert.equal(s.unrepliedNegative, 1)
  assert.equal(s.distribution[5], 1)
})

test("reviews: only reviews above the newest one seen are new", () => {
  const before = [r("b", 5), r("c", 4)]
  assert.deepEqual(newSince(before, [r("a", 1), r("b", 5), r("c", 4)]).map((x) => x.key), ["a"])
  // c removed, d slides into view: not new.
  assert.deepEqual(newSince(before, [r("b", 5), r("d", 3)]).map((x) => x.key), [])
  assert.deepEqual(newSince([], [r("a", 1)]), [])
})

test("reviews: keys and mapping match the API's review monitor", () => {
  assert.equal(reviewKey({ author_url: "https://g/u/1", author_name: "A" }), "https://g/u/1")
  assert.equal(reviewKey({ author_name: "A", date: "2026-01-01" }), "A|2026-01-01")
  const m = toReview({ author_name: "A", rating: 2, text: "bad", owner_reply: "sorry" })
  assert.equal(m.replied, true)
  assert.equal(toReview({ author: "B", rating: 5, replied: false }).author, "B")
})

test("citations: worst first, problems in words", () => {
  const rows = sortCitations([
    { directory: "yelp", status: "consistent" },
    { directory: "bbb", status: "not_found" },
    { directory: "manta", status: "inconsistent", phone_match: false, address_match: false, stale: true },
  ])
  assert.deepEqual(rows.map((x) => x.directory), ["manta", "bbb", "yelp"])
  assert.equal(citationProblem(rows[0]), "Wrong address, phone (old details)")
  assert.equal(citationProblem(rows[1]), "Not listed")
  assert.equal(citationProblem(rows[2]), null)
})

test("CSV escapes and orders columns", () => {
  const csv = scansCsv([
    { completed_at: "2026-12-01T10:00:00Z", keyword: 'plumber, "24h"', engine: "apple", grid_size: "5x5", radius_miles: 3, solv: 40, arp: 2.5, atrp: 9, found_in: 20, total_points: 25, source: "weekly" },
  ])
  const [header, line] = csv.trim().split("\n")
  assert.equal(header, "date,keyword,map,grid,radius_miles,solv_pct,arp,atrp,points_found,points_total,source")
  assert.equal(line, '2026-12-01,"plumber, ""24h""",apple,5x5,3,40,2.5,9,20,25,weekly')
})

test("directory labels", async () => {
  const { directoryLabel } = await import("../lib/grid.ts")
  assert.equal(directoryLabel("bbb"), "BBB")
  assert.equal(directoryLabel("yelp"), "Yelp")
})
