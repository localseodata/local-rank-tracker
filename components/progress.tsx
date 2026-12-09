"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

/** Drives running scans and audits forward while the page is open, and
 *  refreshes it when they finish. */
export function Progress({ businessId, scans, audit }: { businessId: string; scans: number; audit: boolean }) {
  const router = useRouter()
  const [left, setLeft] = useState(scans)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let stop = false
    async function step() {
      try {
        const res = await fetch(`/api/businesses/${businessId}/advance`, { method: "POST" })
        const body = await res.json()
        if (!res.ok) throw new Error(body.error ?? "Something went wrong.")
        setLeft(body.scans.running + body.scans.queued)
        setError(body.scans.error ?? null)
        if (body.scans.done || body.audit === "complete" || body.audit === "failed") router.refresh()
        if (!body.scans.running && !body.scans.queued && body.audit !== "running") return
      } catch (err) {
        setError((err as Error).message)
      }
      if (!stop) setTimeout(step, 5000)
    }
    step()
    return () => {
      stop = true
    }
  }, [businessId, router])

  const total = Math.max(scans, 1)
  return (
    <div className="card no-print border-brand/30">
      {scans > 0 && (
        <>
          <div className="flex items-baseline justify-between">
            <p className="font-semibold">Scanning the grid…</p>
            <p className="text-sm text-slate-500">
              {Math.max(0, scans - left)} of {scans} keywords done
            </p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded bg-slate-100">
            <div className="h-full bg-brand transition-all" style={{ width: `${Math.max(4, ((scans - left) / total) * 100)}%` }} />
          </div>
        </>
      )}
      {audit && <p className={scans ? "mt-3 text-sm text-slate-600" : "font-semibold"}>Checking directories for citations…</p>}
      <p className="mt-2 text-sm text-slate-500">Each scan takes about 30 seconds. You can leave this page and come back.</p>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  )
}
