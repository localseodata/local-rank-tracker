import Link from "next/link"
import { notFound } from "next/navigation"
import { requireViewer } from "@/lib/auth"
import { getBusiness, keywordsFor } from "@/lib/businesses"
import { keywordRows } from "@/lib/summary"
import { openScanCount, recentFailures } from "@/lib/scans"
import { latestAudit, latestCompleteAudit, missingForAudit } from "@/lib/citations"
import { latestSnapshot, reviewEvents } from "@/lib/reviews"
import { syncRankings, syncReviews, trackingOptions } from "@/lib/monitor"
import { tileConfig } from "@/lib/tiles"
import { deleteBusinessAction, deleteKeywordAction } from "@/app/actions"
import { CitationsSection, GridGallery, Overview, RankingsTable, ReviewsSection, SolvTrend } from "@/components/sections"
import {
  AuditButton,
  DetailsForm,
  GridSettingsForm,
  KeywordsForm,
  RefreshReviewsButton,
  RunScansButton,
  TrackingForm,
} from "@/components/forms"
import { Progress } from "@/components/progress"

export const dynamic = "force-dynamic"

export default async function BusinessPage({ params }: { params: Promise<{ id: string }> }) {
  const { canEdit } = await requireViewer()
  const id = (await params).id
  let b = await getBusiness(id)
  if (!b) notFound()

  // Copy in anything the weekly and daily monitors finished since last time. Free.
  if (b.rank_monitor_id || b.review_monitor_id) {
    await Promise.all([syncRankings(b), syncReviews(b)])
    b = (await getBusiness(id))!
  }

  const [keywords, rows, open, failures, audit, auditDone, snapshot, events, tracking] = await Promise.all([
    keywordsFor(b.id),
    keywordRows(b.id),
    openScanCount(b.id),
    recentFailures(b.id),
    latestAudit(b.id),
    latestCompleteAudit(b.id),
    latestSnapshot(b.id),
    reviewEvents(b.id),
    trackingOptions(b.id),
  ])
  const tiles = tileConfig()
  const auditRunning = audit?.status === "running"
  const missing = missingForAudit(b)

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">{b.category ?? "Local business"}</p>
          <h1 className="text-3xl font-bold tracking-tight">{b.name}</h1>
          <p className="text-slate-500">
            {b.address ?? b.location}
            {b.phone && <> · {b.phone}</>}
            {b.website && (
              <>
                {" · "}
                <a href={b.website} className="hover:underline" target="_blank" rel="noreferrer">
                  {b.domain}
                </a>
              </>
            )}
          </p>
          {!b.place_id && <p className="mt-1 text-sm text-amber-700">Matched by name: no Google listing was confirmed.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/r/${b.report_token}`} className="btn-ghost" target="_blank">
            Client report
          </Link>
          {rows.length > 0 && (
            <a href={`/api/businesses/${b.id}/csv`} className="btn-ghost">
              CSV
            </a>
          )}
          {canEdit && keywords.length > 0 && <RunScansButton businessId={b.id} keywordCount={keywords.length} size={b.grid_size} />}
        </div>
      </div>

      {canEdit && (open > 0 || auditRunning) && <Progress businessId={b.id} scans={open} audit={auditRunning} />}

      <Overview rows={rows} snapshot={snapshot} audit={auditDone?.parsed} />

      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-semibold">Rankings</h2>
          <p className="text-sm text-slate-500">
            {b.grid_size} grid, {b.radius_miles} miles to the edge
          </p>
        </div>
        {rows.length ? (
          <>
            <GridGallery rows={rows} tiles={tiles} />
            <div className="card">
              <RankingsTable rows={rows} businessId={b.id} linkKeywords />
            </div>
            <div className="card">
              <h3 className="font-semibold">Share of local voice over time</h3>
              <div className="mt-3">
                <SolvTrend rows={rows} />
              </div>
            </div>
          </>
        ) : (
          <div className="card text-slate-600">
            {keywords.length
              ? canEdit
                ? "No scans yet. Run one to see the grid."
                : "No scans yet."
              : canEdit
                ? "Add the keywords customers search for, then run a scan."
                : "No keywords yet."}
          </div>
        )}
        {canEdit && failures.length > 0 && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {failures.slice(0, 3).map((f) => (
              <p key={f.id}>
                {f.keyword}: {f.error}
              </p>
            ))}
          </div>
        )}
      </section>

      {canEdit && (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="card">
            <h2 className="text-lg font-semibold">Keywords</h2>
            <ul className="mt-3 divide-y divide-slate-100">
              {keywords.map((k) => (
                <li key={k.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
                  <span>{k.keyword}</span>
                  <span className="flex items-center gap-3">
                    <RunScansButton businessId={b.id} keywordCount={1} size={b.grid_size} keywordId={k.id} label="Scan" ghost />
                    <form action={deleteKeywordAction}>
                      <input type="hidden" name="business_id" value={b.id} />
                      <input type="hidden" name="id" value={k.id} />
                      <button className="text-slate-400 hover:text-red-600" aria-label={`Remove ${k.keyword}`}>
                        ✕
                      </button>
                    </form>
                  </span>
                </li>
              ))}
            </ul>
            <KeywordsForm businessId={b.id} />
            <div className="mt-6 border-t border-slate-100 pt-4">
              <GridSettingsForm businessId={b.id} size={b.grid_size} radius={b.radius_miles} />
            </div>
          </div>
          <div className="card">
            <h2 className="text-lg font-semibold">Weekly tracking and alerts</h2>
            <p className="mt-1 text-sm text-slate-500">
              Runs on your Local SEO Data account, so there&apos;s nothing to schedule on your host. Results appear here when you
              open the page.
            </p>
            <div className="mt-4">
              <TrackingForm
                businessId={b.id}
                keywordCount={keywords.length}
                size={b.grid_size}
                current={{
                  rankings: !!b.rank_monitor_id,
                  reviews: !!b.review_monitor_id,
                  email: tracking?.email ?? true,
                  slack: tracking?.slack,
                  webhook: tracking?.webhook,
                }}
              />
            </div>
          </div>
        </section>
      )}

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Reviews</h2>
          {canEdit && <RefreshReviewsButton businessId={b.id} />}
        </div>
        <div className="mt-4">
          <ReviewsSection snapshot={snapshot} events={events} />
        </div>
      </section>

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Citations</h2>
            <p className="text-sm text-slate-500">
              Name, address and phone on 18 directories plus the ones for its industry, compared with the Google listing.
            </p>
          </div>
          {canEdit && !auditRunning && missing.length === 0 && <AuditButton businessId={b.id} again={!!auditDone} />}
        </div>
        <div className="mt-4">
          {canEdit && missing.length > 0 ? (
            <p className="text-sm text-amber-700">Add the business&apos;s {missing.join(" and ")} under Details to check citations.</p>
          ) : (
            <CitationsSection audit={auditDone?.parsed} showAll={canEdit} />
          )}
          {audit?.status === "failed" && canEdit && <p className="mt-2 text-sm text-red-600">Last check failed: {audit.error}</p>}
        </div>
      </section>

      {canEdit && (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="card">
            <h2 className="text-lg font-semibold">Details</h2>
            <p className="mt-1 text-sm text-slate-500">Taken from Google. Citations are compared with these.</p>
            <div className="mt-4">
              <DetailsForm b={b} />
            </div>
          </div>
          <div className="card">
            <h2 className="text-lg font-semibold">Remove business</h2>
            <p className="mt-1 text-sm text-slate-500">Deletes its scans and history here and stops its monitors. It can&apos;t be undone.</p>
            <form action={deleteBusinessAction} className="mt-4">
              <input type="hidden" name="id" value={b.id} />
              <button className="btn-ghost text-red-600 hover:border-red-500">Remove {b.name}</button>
            </form>
          </div>
        </section>
      )}
    </div>
  )
}
