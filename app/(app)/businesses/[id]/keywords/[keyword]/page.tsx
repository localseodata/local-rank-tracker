import Link from "next/link"
import { notFound } from "next/navigation"
import { requireViewer } from "@/lib/auth"
import { getBusiness } from "@/lib/businesses"
import { keywordHistory } from "@/lib/scans"
import { fmt, fmtDate } from "@/lib/summary"
import { tileConfig } from "@/lib/tiles"
import { GridView } from "@/components/grid-view"
import { HeatmapLegend, Heatmap } from "@/components/heatmap"
import { TrendChart } from "@/components/trend-chart"
import { Stat } from "@/components/sections"
import { ENGINES, ENGINE_LABELS, asEngine, isEngine, parseGrid } from "@/lib/grid"

export const dynamic = "force-dynamic"

export default async function KeywordPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; keyword: string }>
  searchParams: Promise<{ map?: string }>
}) {
  await requireViewer()
  const { id, keyword: raw } = await params
  const { map } = await searchParams
  const keyword = decodeURIComponent(raw)
  const b = await getBusiness(id)
  if (!b) notFound()
  const every = await keywordHistory(b.id, keyword)
  // Each map's scans are their own series: Apple and Bing rank differently.
  const engines = ENGINES.filter((e) => every.some((s) => asEngine(s.engine) === e))
  const engine = isEngine(map) && engines.includes(map) ? map : engines[0]
  const history = every.filter((s) => asEngine(s.engine) === engine)
  if (!history.length) notFound()
  const latestOn = (e: (typeof engines)[number]) => every.filter((s) => asEngine(s.engine) === e).at(-1)
  const latest = history[history.length - 1]
  const first = history[0]
  const at = (s: (typeof history)[number]) => s.completed_at ?? s.created_at

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/businesses/${b.id}`} className="text-sm text-slate-500 hover:underline">
          ← {b.name}
        </Link>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">“{latest.keyword}”</h1>
        <p className="text-slate-500">
          {ENGINE_LABELS[engine]} · {latest.grid_size} grid, {latest.radius_miles} miles · scanned {fmtDate(latest.completed_at)}
          {latest.source === "weekly" && " (weekly)"}
        </p>
        {engines.length > 1 && (
          <nav className="mt-4 flex flex-wrap gap-2" aria-label="Map">
            {engines.map((e) => {
              const last = latestOn(e)
              return (
                <Link
                  key={e}
                  href={`/businesses/${b.id}/keywords/${encodeURIComponent(latest.keyword)}?map=${e}`}
                  aria-current={e === engine ? "page" : undefined}
                  className={
                    e === engine
                      ? "rounded-lg border border-slate-900 bg-slate-900 px-3 py-1.5 text-sm font-medium text-white"
                      : "rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-slate-400"
                  }
                >
                  {ENGINE_LABELS[e]}
                  <span className="ml-2 opacity-70">SoLV {fmt(last?.solv ?? null, "%")}</span>
                </Link>
              )
            })}
          </nav>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="SoLV" value={fmt(latest.solv, "%")} sub={history.length > 1 ? `${fmt(first.solv, "%")} on ${fmtDate(first.completed_at)}` : "In the map pack"} />
        <Stat label="ARP" value={fmt(latest.arp)} sub="Average rank where found" />
        <Stat label="ATRP" value={fmt(latest.atrp)} sub="Every point, not found as 21" />
        <Stat label="Found" value={`${latest.found_in ?? 0}/${latest.total_points ?? 0}`} sub="Points with it in the top 20" />
      </div>

      <div className="card space-y-3">
        <GridView scan={latest} tiles={tileConfig()} height={520} />
        <HeatmapLegend />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="font-semibold">Share of local voice</h2>
          <div className="mt-3">
            <TrendChart series={[{ label: "SoLV", color: "#2563eb", points: history.map((s) => ({ at: at(s), value: s.solv })) }]} min={0} max={100} format={(v) => `${Math.round(v)}%`} />
          </div>
        </div>
        <div className="card">
          <h2 className="font-semibold">Average rank (ATRP)</h2>
          <div className="mt-3">
            <TrendChart series={[{ label: "ATRP", color: "#ea580c", points: history.map((s) => ({ at: at(s), value: s.atrp })) }]} min={1} max={21} invert />
          </div>
        </div>
      </div>

      {history.length > 1 && (
        <div className="card">
          <h2 className="font-semibold">Every scan</h2>
          <div className="mt-4 flex gap-4 overflow-x-auto pb-2">
            {[...history].reverse().map((s) => (
              <figure key={s.id} className="shrink-0 text-center">
                <Heatmap grid={parseGrid(s.grid)} size={120} />
                <figcaption className="mt-1 text-xs text-slate-500">
                  {fmtDate(s.completed_at)}
                  <br />
                  SoLV {fmt(s.solv, "%")}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
