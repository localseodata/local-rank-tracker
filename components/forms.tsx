"use client"

import { useActionState, useState } from "react"
import {
  addKeywordsAction,
  auditAction,
  findBusinessAction,
  gridSettingsAction,
  refreshReviewsAction,
  runScansAction,
  trackingAction,
  updateBusinessAction,
  type FindState,
} from "@/app/actions"
import { ENGINES, ENGINE_LABELS, GRID_SIZES, estimateCredits, type Engine } from "@/lib/grid"

type State = { ok?: string; error?: string } | null

function Note({ state }: { state: State }) {
  if (!state) return null
  return state.error ? (
    <p className="mt-2 text-sm text-red-600">{state.error}</p>
  ) : state.ok ? (
    <p className="mt-2 text-sm text-emerald-700">{state.ok}</p>
  ) : null
}

export function NewBusinessForm() {
  const [state, action, pending] = useActionState<FindState | null, FormData>(findBusinessAction, null)
  const [keywords, setKeywords] = useState("")
  return (
    <form action={action} className="mt-6 space-y-4">
      <div>
        <label className="label" htmlFor="name">
          Business name, as it appears on Google Maps
        </label>
        <input id="name" name="name" className="input" defaultValue={state?.name} placeholder="Acme Plumbing" required />
      </div>
      <div>
        <label className="label" htmlFor="location">
          City
        </label>
        <input id="location" name="location" className="input" defaultValue={state?.location} placeholder="Buffalo, NY" required />
      </div>
      <div>
        <label className="label" htmlFor="keywords">
          Keywords to track <span className="font-normal text-slate-500">(one per line, optional)</span>
        </label>
        <textarea
          id="keywords"
          name="keywords"
          rows={4}
          className="input"
          value={keywords}
          onChange={(e) => setKeywords(e.target.value)}
          placeholder={"plumber\nemergency plumber\nwater heater repair"}
        />
      </div>

      {state?.suggestions?.length ? (
        <fieldset className="rounded-lg border border-amber-300 bg-amber-50 p-4">
          <legend className="px-1 text-sm font-semibold text-amber-900">Which listing is it?</legend>
          <div className="space-y-2">
            {state.suggestions.map((s, i) => (
              <label key={s.place_id ?? i} className="flex cursor-pointer items-start gap-3 rounded-md bg-white p-3 text-sm">
                <input type="radio" name="place_id" value={s.place_id ?? ""} defaultChecked={i === 0} className="mt-1" />
                <span>
                  <span className="font-semibold">{s.name}</span>
                  <span className="block text-slate-500">
                    {[s.address, s.categories?.[0], s.rating && `${s.rating}★ (${s.reviews_count ?? 0})`].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      {state?.error && (
        <div>
          <p className="text-sm text-red-600">{state.error}</p>
          <label className="mt-2 flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" name="anyway" /> Add it anyway and match by name
          </label>
        </div>
      )}

      <button className="btn" disabled={pending}>
        {pending ? "Finding it on Google…" : state?.suggestions?.length ? "Use this listing" : "Find the business"}
      </button>
      <p className="text-xs text-slate-500">Finding the listing costs 5 credits. Scans then track that exact listing.</p>
    </form>
  )
}

export function DetailsForm({ b }: { b: { id: string; address: string | null; phone: string | null; website: string | null } }) {
  const [state, action, pending] = useActionState(updateBusinessAction, null)
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={b.id} />
      <div>
        <label className="label" htmlFor="address">
          Street address
        </label>
        <input id="address" name="address" className="input" defaultValue={b.address ?? ""} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="phone">
            Phone
          </label>
          <input id="phone" name="phone" className="input" defaultValue={b.phone ?? ""} />
        </div>
        <div>
          <label className="label" htmlFor="website">
            Website
          </label>
          <input id="website" name="website" className="input" defaultValue={b.website ?? ""} />
        </div>
      </div>
      <button className="btn-ghost" disabled={pending}>
        Save details
      </button>
      <Note state={state} />
    </form>
  )
}

export function KeywordsForm({ businessId }: { businessId: string }) {
  const [state, action, pending] = useActionState(addKeywordsAction, null)
  return (
    <form action={action} className="mt-4">
      <input type="hidden" name="business_id" value={businessId} />
      <textarea name="keywords" rows={3} className="input" placeholder={"One keyword per line\nemergency plumber\ndrain cleaning"} />
      <button className="btn-ghost mt-2" disabled={pending}>
        Add keywords
      </button>
      <Note state={state} />
    </form>
  )
}

export function GridSettingsForm({
  businessId,
  size,
  radius,
  engines,
}: {
  businessId: string
  size: string
  radius: number
  engines: Engine[]
}) {
  const [state, action, pending] = useActionState(gridSettingsAction, null)
  const [s, setS] = useState(size)
  const [picked, setPicked] = useState<Engine[]>(engines)
  const toggle = (e: Engine, on: boolean) =>
    setPicked((p) => ENGINES.filter((x) => (x === e ? on : p.includes(x))))
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="business_id" value={businessId} />
      <fieldset className="w-full">
        <legend className="label">Maps to scan</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {ENGINES.map((e) => (
            <label key={e} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name={`engine_${e}`}
                checked={picked.includes(e)}
                onChange={(ev) => toggle(e, ev.target.checked)}
              />
              {ENGINE_LABELS[e]}
              <span className="text-slate-500">· {e === "google" ? 2 : 3} credits a point</span>
            </label>
          ))}
        </div>
        {picked.some((e) => e !== "google") && (
          <p className="mt-1 text-xs text-slate-500">
            Apple Maps and Bing Maps match the business by name, so keep it as those maps list it.
          </p>
        )}
      </fieldset>
      <div>
        <label className="label" htmlFor="grid_size">
          Grid
        </label>
        <select id="grid_size" name="grid_size" className="input" value={s} onChange={(e) => setS(e.target.value)}>
          {GRID_SIZES.map((g) => (
            <option key={g} value={g}>
              {g} · {estimateCredits(1, g, picked.length ? picked : ["google"])} credits a keyword
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="radius_miles">
          Radius (miles)
        </label>
        <input id="radius_miles" name="radius_miles" type="number" step="0.25" min="0.25" max="50" defaultValue={radius} className="input w-28" />
      </div>
      <button className="btn-ghost" disabled={pending}>
        Save
      </button>
      <Note state={state} />
    </form>
  )
}

export function RunScansButton({
  businessId,
  keywordCount,
  size,
  engines,
  keywordId,
  label,
  ghost,
}: {
  businessId: string
  keywordCount: number
  size: string
  engines: Engine[]
  keywordId?: string
  label?: string
  ghost?: boolean
}) {
  const [state, action, pending] = useActionState(runScansAction, null)
  const credits = estimateCredits(keywordId ? 1 : keywordCount, size, engines)
  return (
    <form action={action} className="inline-block">
      <input type="hidden" name="business_id" value={businessId} />
      {keywordId && <input type="hidden" name="keyword_id" value={keywordId} />}
      <button className={ghost ? "btn-ghost" : "btn"} disabled={pending || !keywordCount}>
        {pending ? "Starting…" : (label ?? `Scan ${keywordCount} keyword${keywordCount === 1 ? "" : "s"}`)}
        <span className="font-normal opacity-80">· {credits} credits</span>
      </button>
      {state?.error && <p className="mt-2 max-w-sm text-sm text-red-600">{state.error}</p>}
    </form>
  )
}

export function AuditButton({ businessId, again }: { businessId: string; again: boolean }) {
  const [state, action, pending] = useActionState(auditAction, null)
  return (
    <form action={action}>
      <input type="hidden" name="business_id" value={businessId} />
      <button className={again ? "btn-ghost" : "btn"} disabled={pending}>
        {pending ? "Checking directories…" : again ? "Check again" : "Check citations"}
        <span className="font-normal opacity-80">· up to 58 credits</span>
      </button>
      {state?.error && <p className="mt-2 max-w-sm text-sm text-red-600">{state.error}</p>}
    </form>
  )
}

export function RefreshReviewsButton({ businessId }: { businessId: string }) {
  const [state, action, pending] = useActionState(refreshReviewsAction, null)
  return (
    <form action={action}>
      <input type="hidden" name="business_id" value={businessId} />
      <button className="btn-ghost" disabled={pending}>
        {pending ? "Reading reviews…" : "Read newest reviews"}
        <span className="font-normal opacity-80">· 2 credits</span>
      </button>
      {state?.error && <p className="mt-2 max-w-sm text-sm text-red-600">{state.error}</p>}
    </form>
  )
}

export function TrackingForm({
  businessId,
  keywordCount,
  size,
  engines,
  current,
}: {
  businessId: string
  keywordCount: number
  size: string
  engines: Engine[]
  current: { rankings: boolean; reviews: boolean; email: boolean; slack?: string; webhook?: string }
}) {
  const [state, action, pending] = useActionState(trackingAction, null)
  const [rankings, setRankings] = useState(current.rankings)
  const [reviews, setReviews] = useState(current.reviews)
  const weekly = estimateCredits(keywordCount, size, engines)
  const monthly = (rankings ? Math.round(weekly * 4.35) : 0) + (reviews ? 60 : 0)
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="business_id" value={businessId} />
      <label className="flex items-start gap-3">
        <input type="checkbox" name="rankings" checked={rankings} onChange={(e) => setRankings(e.target.checked)} className="mt-1" />
        <span>
          <span className="font-medium">Scan every keyword weekly</span>
          <span className="block text-sm text-slate-500">
            Mondays, on {engines.map((e) => ENGINE_LABELS[e]).join(" and ")}. Alerts when share of the map pack moves 10
            points or the average rank moves a place. {weekly} credits a week.
          </span>
        </span>
      </label>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="reviews" checked={reviews} onChange={(e) => setReviews(e.target.checked)} className="mt-1" />
        <span>
          <span className="font-medium">Check Google reviews daily</span>
          <span className="block text-sm text-slate-500">
            Alerts on every new review, sooner on 3 stars or fewer, and when the average rating moves. 2 credits a day.
          </span>
        </span>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="email" defaultChecked={current.email} /> Email me the alerts
        </label>
        <div />
        <div>
          <label className="label" htmlFor="slack">
            Slack incoming webhook <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input id="slack" name="slack" className="input" defaultValue={current.slack} placeholder="https://hooks.slack.com/services/…" />
        </div>
        <div>
          <label className="label" htmlFor="webhook">
            Webhook URL <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input id="webhook" name="webhook" className="input" defaultValue={current.webhook} placeholder="https://…" />
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button className="btn" disabled={pending}>
          Save
        </button>
        <span className="text-sm text-slate-500">About {monthly.toLocaleString()} credits a month.</span>
      </div>
      <Note state={state} />
    </form>
  )
}
