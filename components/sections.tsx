// Sections shared by the business page and the white-label client report.

import Link from "next/link"
import { Heatmap, HeatmapLegend } from "./heatmap"
import { GridView } from "./grid-view"
import { TrendChart, PALETTE } from "./trend-chart"
import type { TileConfig } from "./geogrid-map"
import type { KeywordRow } from "@/lib/summary"
import { enginesIn, fmt, fmtDate, mean } from "@/lib/summary"
import type { Snapshot, ReviewEvent } from "@/lib/reviews"
import type { AuditResult } from "@/lib/citations"
import { ENGINE_LABELS, ENGINE_SHORT, citationProblem, directoryLabel, sortCitations, summarizeReviews, type Engine } from "@/lib/grid"

function Change({ value, suffix = "" }: { value: number | null; suffix?: string }) {
  if (value === null || value === 0) return <span className="text-slate-400">–</span>
  const up = value > 0
  return (
    <span className={up ? "text-emerald-700" : "text-red-600"}>
      {up ? "▲" : "▼"} {Math.abs(value)}
      {suffix}
    </span>
  )
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: React.ReactNode }) {
  return (
    <div className="card">
      <p className="eyebrow">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  )
}

export function Overview({ rows, snapshot, audit }: { rows: KeywordRow[]; snapshot?: Snapshot; audit?: AuditResult }) {
  // Maps rank differently, so the headline figures come from one: Google when
  // it is scanned, otherwise the first that is.
  const engines = enginesIn(rows)
  const primary = engines[0]
  const own = rows.filter((r) => r.engine === primary)
  const on = engines.length > 1 && primary ? ` on ${ENGINE_LABELS[primary]}` : ""
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Stat label="Share of local voice" value={fmt(mean(own, (r) => r.latest.solv), "%")} sub={`Grid points in the map pack, averaged across keywords${on}`} />
      <Stat label="Average rank" value={fmt(mean(own, (r) => r.latest.atrp))} sub={`ATRP: every grid point, not found counted as 21${on}`} />
      <Stat
        label="Google rating"
        value={snapshot?.average_rating ? `${snapshot.average_rating}★` : "–"}
        sub={snapshot?.total_reviews ? `${snapshot.total_reviews.toLocaleString()} reviews` : "Not read yet"}
      />
      <Stat
        label="Citation consistency"
        value={audit?.consistency_score !== undefined && audit?.consistency_score !== null ? `${audit.consistency_score}` : "–"}
        sub={audit ? `${audit.inconsistent} to fix · ${audit.not_found} missing` : "Not checked yet"}
      />
    </div>
  )
}

export function RankingsTable({ rows, businessId, linkKeywords }: { rows: KeywordRow[]; businessId: string; linkKeywords: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
            <th className="py-2 pr-3 font-medium">Keyword</th>
            <th className="py-2 pr-3 font-medium">Grid</th>
            <th className="py-2 pr-3 text-right font-medium" title="Share of local voice: grid points where it ranks 1-3">SoLV</th>
            <th className="py-2 pr-3 text-right font-medium" title="Average rank where found">ARP</th>
            <th className="py-2 pr-3 text-right font-medium" title="Average rank across every point, not found as 21">ATRP</th>
            <th className="py-2 pr-3 text-right font-medium">Found</th>
            <th className="py-2 text-right font-medium">Scanned</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.engine}:${r.keyword}`} className="border-b border-slate-100 align-middle">
              <td className="py-2 pr-3 font-medium">
                {linkKeywords ? (
                  <Link
                    className="hover:text-brand hover:underline"
                    href={`/businesses/${businessId}/keywords/${encodeURIComponent(r.keyword)}?map=${r.engine}`}
                  >
                    {r.keyword}
                  </Link>
                ) : (
                  r.keyword
                )}
              </td>
              <td className="py-1 pr-3">
                <Heatmap grid={r.grid} size={56} label={`Grid for ${r.keyword}`} />
              </td>
              <td className="py-2 pr-3 text-right tabular-nums">
                <span className="font-semibold">{fmt(r.latest.solv, "%")}</span>
                <span className="block text-xs">
                  <Change value={r.solvChange} suffix=" pts" />
                </span>
              </td>
              <td className="py-2 pr-3 text-right tabular-nums">{fmt(r.latest.arp)}</td>
              <td className="py-2 pr-3 text-right tabular-nums">
                {fmt(r.latest.atrp)}
                <span className="block text-xs">
                  <Change value={r.atrpChange} />
                </span>
              </td>
              <td className="py-2 pr-3 text-right tabular-nums">
                {r.latest.found_in ?? 0}/{r.latest.total_points ?? 0}
              </td>
              <td className="py-2 text-right text-slate-500">{fmtDate(r.latest.completed_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Each keyword's latest grid on the map, largest share first. */
export function GridGallery({ rows, tiles, limit = 6, interactive = true }: { rows: KeywordRow[]; tiles: TileConfig; limit?: number; interactive?: boolean }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-5 md:grid-cols-2">
        {rows.slice(0, limit).map((r) => (
          <figure key={`${r.engine}:${r.keyword}`} className="card break-inside-avoid">
            <figcaption className="mb-3 flex items-baseline justify-between gap-2">
              <span className="font-semibold">{r.keyword}</span>
              <span className="text-sm text-slate-500">
                SoLV {fmt(r.latest.solv, "%")} · ATRP {fmt(r.latest.atrp)}
              </span>
            </figcaption>
            <GridView scan={r.latest} tiles={tiles} height={320} interactive={interactive} />
          </figure>
        ))}
      </div>
      <HeatmapLegend />
    </div>
  )
}

/** Each keyword's share of the map pack on every map it was scanned on, side
 *  by side. Shown when a business is scanned on more than one map. */
export function EngineComparison({ rows }: { rows: KeywordRow[] }) {
  const engines = enginesIn(rows)
  const keywords = [...new Map(rows.map((r) => [r.keyword.toLowerCase(), r.keyword])).values()].sort((a, b) => a.localeCompare(b))
  const cell = (keyword: string, e: Engine) => rows.find((r) => r.engine === e && r.keyword.toLowerCase() === keyword.toLowerCase())
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
            <th className="py-2 pr-3 font-medium">Keyword</th>
            {engines.map((e) => (
              <th key={e} className="py-2 pr-3 text-right font-medium" title={`Share of local voice on ${ENGINE_LABELS[e]}`}>
                {ENGINE_SHORT[e]} SoLV
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {keywords.map((k) => (
            <tr key={k} className="border-b border-slate-100">
              <td className="py-2 pr-3 font-medium">{k}</td>
              {engines.map((e) => {
                const r = cell(k, e)
                return (
                  <td key={e} className="py-2 pr-3 text-right tabular-nums">
                    {r ? (
                      <>
                        <span className="font-semibold">{fmt(r.latest.solv, "%")}</span>
                        <span className="ml-2 text-xs text-slate-500">ATRP {fmt(r.latest.atrp)}</span>
                      </>
                    ) : (
                      <span className="text-slate-400">–</span>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
          <tr className="bg-slate-50 font-semibold">
            <td className="py-2 pr-3">Average</td>
            {engines.map((e) => (
              <td key={e} className="py-2 pr-3 text-right tabular-nums">
                {fmt(mean(rows.filter((r) => r.engine === e), (r) => r.latest.solv), "%")}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

/** The rankings of each map in turn: grids, the table and the trend. With
 *  one map there are no map headings. */
export function RankingsByEngine({
  rows,
  tiles,
  businessId,
  report = false,
}: {
  rows: KeywordRow[]
  tiles: TileConfig
  businessId: string
  report?: boolean
}) {
  const engines = enginesIn(rows)
  const multi = engines.length > 1
  return (
    <div className="space-y-8">
      {multi && (
        <div className="card">
          <h3 className="font-semibold">Google vs Apple vs Bing</h3>
          <p className="mt-1 text-sm text-slate-500">The share of each map&apos;s pack this business holds, keyword by keyword.</p>
          <div className="mt-3">
            <EngineComparison rows={rows} />
          </div>
        </div>
      )}
      {engines.map((e) => {
        const own = rows.filter((r) => r.engine === e)
        return (
          <div key={e} className="space-y-4">
            {multi && <h3 className="text-lg font-semibold">{ENGINE_LABELS[e]}</h3>}
            <GridGallery rows={own} tiles={tiles} limit={report ? 8 : 6} interactive={!report} />
            <div className="card">
              <RankingsTable rows={own} businessId={businessId} linkKeywords={!report} />
            </div>
            {(!report || own.some((r) => r.history.length > 1)) && (
              <div className="card">
                <h4 className="font-semibold">Share of local voice over time{multi && ` on ${ENGINE_LABELS[e]}`}</h4>
                <div className="mt-3">
                  <SolvTrend rows={own} />
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export function SolvTrend({ rows }: { rows: KeywordRow[] }) {
  const series = rows.slice(0, 8).map((r, i) => ({
    label: r.keyword,
    color: PALETTE[i % PALETTE.length],
    points: r.history.map((s) => ({ at: s.completed_at ?? s.created_at, value: s.solv })),
  }))
  return <TrendChart series={series} min={0} max={100} format={(v) => `${Math.round(v)}%`} />
}

export function ReviewsSection({ snapshot, events }: { snapshot?: Snapshot; events: ReviewEvent[] }) {
  if (!snapshot) return <p className="text-sm text-slate-500">No reviews read yet.</p>
  const s = summarizeReviews(snapshot.reviews)
  const max = Math.max(1, ...Object.values(s.distribution))
  return (
    <div className="space-y-5">
      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <div>
          <p className="text-4xl font-bold tracking-tight">{snapshot.average_rating ?? "–"}★</p>
          <p className="text-sm text-slate-500">{(snapshot.total_reviews ?? 0).toLocaleString()} Google reviews</p>
          <div className="mt-3 space-y-1">
            {([5, 4, 3, 2, 1] as const).map((star) => (
              <div key={star} className="flex items-center gap-2 text-xs text-slate-600">
                <span className="w-6">{star}★</span>
                <span className="h-2 flex-1 overflow-hidden rounded bg-slate-100">
                  <span className="block h-full bg-amber-400" style={{ width: `${(s.distribution[star] / max) * 100}%` }} />
                </span>
                <span className="w-5 text-right tabular-nums">{s.distribution[star]}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">Of the {s.count} newest. {s.unreplied} without an owner reply.</p>
        </div>
        <ul className="divide-y divide-slate-100">
          {snapshot.reviews.slice(0, 6).map((r) => (
            <li key={r.key} className="py-2 text-sm">
              <div className="flex items-center gap-2">
                <span className={r.rating <= 3 ? "font-semibold text-red-600" : "font-semibold text-amber-600"}>{"★".repeat(Math.round(r.rating))}</span>
                <span className="font-medium">{r.author || "Anonymous"}</span>
                <span className="text-slate-400">{r.date}</span>
                {!r.replied && <span className="rounded bg-slate-100 px-1.5 text-xs text-slate-600">No reply</span>}
              </div>
              {r.text && <p className="mt-1 line-clamp-2 text-slate-700">{r.text}</p>}
            </li>
          ))}
        </ul>
      </div>
      {events.length > 0 && (
        <div>
          <p className="eyebrow">Recent alerts</p>
          <ul className="mt-2 space-y-1 text-sm">
            {events.slice(0, 8).map((e) => (
              <li key={e.id} className="flex gap-2">
                <span className={e.severity === "alert" ? "text-red-600" : e.severity === "warn" ? "text-amber-600" : "text-slate-500"}>●</span>
                <span className="text-slate-500">{fmtDate(e.created_at)}</span>
                <span>{describeReviewEvent(e)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function describeReviewEvent(e: ReviewEvent): string {
  const after = (e.payload.after ?? {}) as Record<string, unknown>
  const before = (e.payload.before ?? {}) as Record<string, unknown>
  const count = typeof after.count === "number" ? after.count : 1
  if (e.type === "new_review") return `${count} new review${count === 1 ? "" : "s"}`
  if (e.type === "negative_review") return `${count} review${count === 1 ? "" : "s"} at ${after.max_rating ?? 3} stars or fewer`
  if (e.type === "rating_changed") return `Rating ${before.average_rating ?? "?"} → ${after.average_rating ?? "?"}`
  return e.type.replace(/_/g, " ")
}

export function CitationsSection({ audit, showAll }: { audit?: AuditResult; showAll: boolean }) {
  if (!audit) return <p className="text-sm text-slate-500">Not checked yet.</p>
  const rows = sortCitations(audit.details).filter((r) => r.status !== "unsupported" && r.status !== "check_failed")
  const shown = showAll ? rows : rows.filter((r) => citationProblem(r))
  return (
    <div>
      <p className="text-sm text-slate-600">
        Found on {audit.found} directories: {audit.consistent} match the Google listing, {audit.inconsistent} don&apos;t,{" "}
        {audit.unverified} can&apos;t be fully checked. Missing from {audit.not_found}.
      </p>
      {shown.length > 0 ? (
        <table className="mt-3 w-full text-sm">
          <tbody>
            {shown.map((r) => {
              const problem = citationProblem(r)
              return (
                <tr key={r.directory} className="border-b border-slate-100">
                  <td className="py-1.5 pr-3 font-medium">{directoryLabel(r.directory)}</td>
                  <td className={`py-1.5 pr-3 ${problem ? "text-red-600" : "text-emerald-700"}`}>{problem ?? (r.status === "unverified" ? "Partly shown" : "Matches")}</td>
                  <td className="py-1.5 text-right">
                    {r.listing_url && (
                      <a href={r.listing_url} className="text-brand hover:underline" target="_blank" rel="noreferrer">
                        Listing
                      </a>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      ) : (
        <p className="mt-3 text-sm text-emerald-700">Every listing found matches.</p>
      )}
    </div>
  )
}
