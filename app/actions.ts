"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { requireAuth, signIn, signOut } from "@/lib/auth"
import { run, setSetting } from "@/lib/db"
import {
  addKeywords,
  createBusiness,
  deleteBusiness,
  getBusiness,
  keywordsFor,
  type Business,
  enginesOf,
} from "@/lib/businesses"
import { queueScans } from "@/lib/scans"
import { AUDIT_MAX_CREDITS, missingForAudit, startAudit } from "@/lib/citations"
import { refreshReviews } from "@/lib/reviews"
import { saveTracking, stopTracking, trackingOptions } from "@/lib/monitor"
import { balance, businessProfile, LsdError, type Profile } from "@/lib/lsd"
import { ENGINES, estimateCredits, isGridSize, normalizeDomain } from "@/lib/grid"

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim()
const page = (id: string) => `/businesses/${id}`

function apiError(err: unknown): string {
  return err instanceof LsdError || err instanceof Error ? err.message : "Couldn't reach Local SEO Data."
}

async function canAfford(needed: number): Promise<string | null> {
  const have = await balance()
  if (have !== null && have < needed) {
    return `This needs about ${needed.toLocaleString()} credits and your key has ${have.toLocaleString()}. Top up at localseodata.com/dashboard.`
  }
  return null
}

export async function loginAction(_: unknown, form: FormData) {
  if (await signIn(str(form, "key"))) redirect("/")
  return { error: "That isn't the key this rank tracker runs on." }
}

export async function logoutAction() {
  await signOut()
  redirect("/login")
}

// ─── Businesses ─────────────────────────────────────────────────────────────

export interface FindState {
  error?: string
  suggestions?: NonNullable<Profile["suggestions"]>
  name?: string
  location?: string
}

/** Look the business up on Google (5 credits) so every scan tracks the exact
 *  listing. When Google has several candidates, the person picks one. */
export async function findBusinessAction(_: FindState | null, form: FormData): Promise<FindState> {
  await requireAuth()
  const name = str(form, "name")
  const location = str(form, "location")
  const placeId = str(form, "place_id")
  if (!name || !location) return { error: "Add the business name and its city.", name, location }

  let profile: Profile
  try {
    profile = (await businessProfile({ business_name: name, location, ...(placeId && { place_id: placeId }) })).data
  } catch (err) {
    return { error: apiError(err), name, location }
  }
  if (!profile.matched) {
    if (profile.suggestions?.length) return { suggestions: profile.suggestions, name, location }
    if (form.get("anyway") !== "on") {
      return { error: "Google Maps has no listing by that name there. Check the spelling, or add it anyway to scan by name.", name, location }
    }
  }
  const id = await createBusiness({
    name: profile.matched ? profile.name || name : name,
    location,
    address: profile.address ?? null,
    phone: profile.phone ?? null,
    website: profile.website ?? null,
    place_id: profile.place_id ?? null,
    cid: profile.cid ?? null,
    category: profile.categories?.[0] ?? null,
    rating: profile.rating ?? null,
    reviews_count: profile.reviews_count ?? null,
  })
  const keywords = str(form, "keywords").split(/[\n,]+/)
  if (keywords.some((k) => k.trim())) await addKeywords(id, keywords)
  redirect(`${page(id)}?new=1`)
}

export async function updateBusinessAction(_: unknown, form: FormData) {
  await requireAuth()
  const b = await getBusiness(str(form, "id"))
  if (!b) return { error: "Business not found." }
  const website = str(form, "website") || null
  await run(
    "UPDATE businesses SET address = ?, phone = ?, website = ?, domain = ? WHERE id = ?",
    str(form, "address") || null,
    str(form, "phone") || null,
    website,
    website ? normalizeDomain(website) : null,
    b.id,
  )
  revalidatePath(page(b.id))
  return { ok: "Saved." }
}

export async function deleteBusinessAction(form: FormData) {
  await requireAuth()
  const b = await getBusiness(str(form, "id"))
  if (b) {
    await stopTracking(b)
    await deleteBusiness(b.id)
  }
  redirect("/")
}

// ─── Keywords and grid ──────────────────────────────────────────────────────

/** Keep the weekly monitor scanning what the business page shows. */
async function resyncTracking(b: Business): Promise<string | undefined> {
  const opts = await trackingOptions(b.id)
  const fresh = await getBusiness(b.id)
  if (!opts || !fresh || !opts.rankings) return
  try {
    await saveTracking(fresh, opts)
  } catch (err) {
    return `Saved, but weekly tracking couldn't be updated: ${apiError(err)}`
  }
}

export async function addKeywordsAction(_: unknown, form: FormData) {
  await requireAuth()
  const b = await getBusiness(str(form, "business_id"))
  if (!b) return { error: "Business not found." }
  const added = await addKeywords(b.id, str(form, "keywords").split(/[\n,]+/))
  const warn = added ? await resyncTracking(b) : undefined
  revalidatePath(page(b.id))
  return warn ? { error: warn } : { ok: added ? `Added ${added}.` : "Nothing new to add." }
}

export async function deleteKeywordAction(form: FormData) {
  await requireAuth()
  const b = await getBusiness(str(form, "business_id"))
  if (!b) return
  await run("DELETE FROM keywords WHERE id = ? AND business_id = ?", str(form, "id"), b.id)
  await resyncTracking(b)
  revalidatePath(page(b.id))
}

export async function gridSettingsAction(_: unknown, form: FormData) {
  await requireAuth()
  const b = await getBusiness(str(form, "business_id"))
  if (!b) return { error: "Business not found." }
  const size = str(form, "grid_size")
  const radius = Number(str(form, "radius_miles"))
  if (!isGridSize(size)) return { error: "Pick a grid size." }
  if (!(radius >= 0.25 && radius <= 50)) return { error: "The radius must be between 0.25 and 50 miles." }
  const engines = ENGINES.filter((e) => form.get(`engine_${e}`) === "on")
  if (!engines.length) return { error: "Pick at least one map to scan." }
  await run(
    "UPDATE businesses SET grid_size = ?, radius_miles = ?, engines = ? WHERE id = ?",
    size,
    radius,
    engines.join(","),
    b.id,
  )
  const warn = await resyncTracking(b)
  revalidatePath(page(b.id))
  return warn ? { error: warn } : { ok: "Saved. The next scans use this grid." }
}

// ─── Running things ─────────────────────────────────────────────────────────

export async function runScansAction(_: unknown, form: FormData) {
  await requireAuth()
  const b = await getBusiness(str(form, "business_id"))
  if (!b) return { error: "Business not found." }
  const only = str(form, "keyword_id")
  const keywords = (await keywordsFor(b.id)).filter((k) => !only || k.id === only)
  if (!keywords.length) return { error: "Add a keyword first." }
  const short = await canAfford(estimateCredits(keywords.length, b.grid_size, enginesOf(b)))
  if (short) return { error: short }
  await queueScans(b, only ? [only] : undefined)
  revalidatePath(page(b.id))
  return { ok: "Scanning." }
}

export async function auditAction(_: unknown, form: FormData) {
  await requireAuth()
  const b = await getBusiness(str(form, "business_id"))
  if (!b) return { error: "Business not found." }
  const missing = missingForAudit(b)
  if (missing.length) return { error: `Add the business's ${missing.join(" and ")} under Details first.` }
  const short = await canAfford(AUDIT_MAX_CREDITS)
  if (short) return { error: short }
  await startAudit(b)
  revalidatePath(page(b.id))
  return { ok: "Checking directories." }
}

export async function refreshReviewsAction(_: unknown, form: FormData) {
  await requireAuth()
  const b = await getBusiness(str(form, "business_id"))
  if (!b) return { error: "Business not found." }
  try {
    await refreshReviews(b)
  } catch (err) {
    return { error: apiError(err) }
  }
  revalidatePath(page(b.id))
  return { ok: "Updated." }
}

export async function trackingAction(_: unknown, form: FormData) {
  await requireAuth()
  const b = await getBusiness(str(form, "business_id"))
  if (!b) return { error: "Business not found." }
  try {
    await saveTracking(b, {
      rankings: form.get("rankings") === "on",
      reviews: form.get("reviews") === "on",
      email: form.get("email") === "on",
      slack: str(form, "slack") || undefined,
      webhook: str(form, "webhook") || undefined,
    })
  } catch (err) {
    revalidatePath(page(b.id))
    return { error: apiError(err) }
  }
  revalidatePath(page(b.id))
  return { ok: "Saved." }
}

export async function brandingAction(_: unknown, form: FormData) {
  await requireAuth()
  await setSetting("brand_name", str(form, "brand_name").slice(0, 80))
  await setSetting("brand_logo", str(form, "brand_logo").slice(0, 500))
  const color = str(form, "brand_color")
  await setSetting("brand_color", /^#[0-9a-f]{6}$/i.test(color) ? color : "#2563eb")
  revalidatePath("/", "layout")
  return { ok: "Saved." }
}
