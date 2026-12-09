import Link from "next/link"
import { listBusinesses } from "@/lib/businesses"
import { keywordRows, mean, fmt } from "@/lib/summary"
import { latestCompleteAudit } from "@/lib/citations"
import { requireViewer } from "@/lib/auth"

export default async function HomePage() {
  const { canEdit } = await requireViewer()
  const businesses = await listBusinesses()

  if (!businesses.length && !canEdit) {
    return <p className="py-16 text-center text-slate-500">The demo has no businesses yet.</p>
  }
  if (!businesses.length) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center">
        <p className="eyebrow">Get started</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Where does your business rank on Google Maps, street by street?</h1>
        <p className="mt-4 text-slate-600">
          Add a business and the keywords its customers search. Each scan checks Google Maps from every point of a grid
          around it and draws the ranks on a map. A 5x5 scan costs 50 credits ($0.25) a keyword.
        </p>
        <Link href="/businesses/new" className="btn mt-8">
          Add a business
        </Link>
      </div>
    )
  }

  const cards = await Promise.all(
    businesses.map(async (b) => {
      const [rows, audit] = await Promise.all([keywordRows(b.id), latestCompleteAudit(b.id)])
      return { b, rows, audit }
    }),
  )

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Businesses</h1>
        {canEdit && (
          <Link href="/businesses/new" className="btn">
            Add a business
          </Link>
        )}
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {cards.map(({ b, rows, audit }) => (
          <Link key={b.id} href={`/businesses/${b.id}`} className="card block transition hover:border-slate-400">
            <p className="eyebrow">{b.category ?? "Local business"}</p>
            <p className="mt-1 text-lg font-semibold">{b.name}</p>
            <p className="text-sm text-slate-500">{b.address ?? b.location}</p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-2xl font-bold tracking-tight">{fmt(mean(rows, (r) => r.latest.solv), "%")}</p>
                <p className="text-xs text-slate-500">SoLV</p>
              </div>
              <div>
                <p className="text-2xl font-bold tracking-tight">{b.rating ? `${b.rating}★` : "–"}</p>
                <p className="text-xs text-slate-500">{b.reviews_count ? `${b.reviews_count} reviews` : "Rating"}</p>
              </div>
              <div>
                <p className="text-2xl font-bold tracking-tight">{audit?.parsed.consistency_score ?? "–"}</p>
                <p className="text-xs text-slate-500">Citations</p>
              </div>
            </div>
            <div className="mt-3 flex gap-2 text-xs">
              <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">{rows.length} keywords</span>
              {b.rank_monitor_id && <span className="rounded bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">Weekly scans</span>}
              {b.review_monitor_id && <span className="rounded bg-amber-50 px-2 py-0.5 font-medium text-amber-700">Review alerts</span>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
