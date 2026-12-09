// The white-label client report: a private link anyone with it can open, with
// the agency's name and logo and no mention of where the data came from.
// "Save as PDF" prints the same page.

import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { businessByReportToken } from "@/lib/businesses"
import { keywordRows, fmtDate } from "@/lib/summary"
import { latestCompleteAudit } from "@/lib/citations"
import { latestSnapshot, reviewEvents } from "@/lib/reviews"
import { getBrand } from "@/lib/brand"
import { tileConfig } from "@/lib/tiles"
import { CitationsSection, GridGallery, Overview, RankingsTable, ReviewsSection, SolvTrend } from "@/components/sections"
import { PrintButton } from "./print-button"

export const dynamic = "force-dynamic"

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const b = await businessByReportToken((await params).token)
  return { title: b ? `Local SEO report: ${b.name}` : "Report", robots: { index: false, follow: false } }
}

export default async function ReportPage({ params }: { params: Promise<{ token: string }> }) {
  const b = await businessByReportToken((await params).token)
  if (!b) notFound()
  const [brand, rows, audit, snapshot, events] = await Promise.all([
    getBrand(),
    keywordRows(b.id),
    latestCompleteAudit(b.id),
    latestSnapshot(b.id),
    reviewEvents(b.id, 10),
  ])
  const latestAt = rows.map((r) => r.latest.completed_at ?? "").sort().pop() || null

  return (
    <div style={{ ["--color-brand" as string]: brand.color }} className="min-h-screen bg-white">
      <div className="mx-auto max-w-5xl px-6 py-10">
        <header className="flex items-center justify-between border-b border-slate-200 pb-6">
          <div className="flex items-center gap-3">
            {brand.logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brand.logo} alt={brand.name} className="h-10 w-auto" />
            )}
            {brand.name && <span className="text-lg font-semibold">{brand.name}</span>}
          </div>
          <PrintButton />
        </header>

        <div className="mt-8">
          <p className="eyebrow">Local search report</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{b.name}</h1>
          <p className="text-slate-500">
            {b.address ?? b.location}
            {latestAt && <> · {fmtDate(latestAt)}</>}
          </p>
          <p className="mt-4 max-w-3xl text-slate-700">
            Where {b.name} shows up on Google Maps across its area, what customers say in its Google reviews, and whether its
            name, address and phone are listed correctly on the directories Google and AI assistants read. Each map shows the
            rank from that spot: green is the top 3, the map pack that gets most of the calls.
          </p>
        </div>

        <div className="mt-8 space-y-8">
          <Overview rows={rows} snapshot={snapshot} audit={audit?.parsed} />
          {rows.length > 0 && (
            <>
              <section>
                <h2 className="mb-3 text-xl font-semibold">Rankings on the map</h2>
                <GridGallery rows={rows} tiles={tileConfig()} limit={8} interactive={false} />
              </section>
              <section className="card">
                <h2 className="text-lg font-semibold">Every keyword</h2>
                <div className="mt-3">
                  <RankingsTable rows={rows} businessId={b.id} linkKeywords={false} />
                </div>
              </section>
              {rows.some((r) => r.history.length > 1) && (
                <section className="card">
                  <h2 className="text-lg font-semibold">Over time</h2>
                  <div className="mt-3">
                    <SolvTrend rows={rows} />
                  </div>
                </section>
              )}
            </>
          )}
          {snapshot && (
            <section className="card">
              <h2 className="text-lg font-semibold">Reviews</h2>
              <div className="mt-3">
                <ReviewsSection snapshot={snapshot} events={events} />
              </div>
            </section>
          )}
          {audit && (
            <section className="card">
              <h2 className="text-lg font-semibold">Citations</h2>
              <div className="mt-3">
                <CitationsSection audit={audit.parsed} showAll={false} />
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
