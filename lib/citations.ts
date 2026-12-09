// Citation health: /v1/audit/citation checks the core directories plus the
// business's industry set and compares each listing's name, address and phone
// with the Google listing's.

import "server-only"
import { all, newId, now, one, run } from "./db"
import { citationAudit, citationStatus, LsdError, type CitationResult } from "./lsd"
import type { Business } from "./businesses"
import type { CitationRow } from "./grid"

export interface AuditRow {
  id: string
  business_id: string
  job_id: string | null
  status: "running" | "complete" | "failed"
  error: string | null
  score: number | null
  result: string | null
  credits: number
  created_at: string
  completed_at: string | null
}

export interface AuditResult {
  consistency_score: number | null
  found: number
  consistent: number
  inconsistent: number
  unverified: number
  not_found: number
  details: CitationRow[]
}

/** Most an audit can cost: 18 core directories plus up to 5 industry ones, at 2.5 each. */
export const AUDIT_MAX_CREDITS = 58

export function missingForAudit(b: Business): string[] {
  return [!b.address && "street address", !b.phone && "phone number"].filter(Boolean) as string[]
}

async function store(id: string, d: CitationResult, credits: number) {
  const result: AuditResult = {
    consistency_score: d.consistency_score ?? null,
    found: d.found ?? 0,
    consistent: d.consistent ?? 0,
    inconsistent: d.inconsistent ?? 0,
    unverified: d.unverified ?? 0,
    not_found: d.not_found ?? 0,
    details: (d.details ?? []) as unknown as CitationRow[],
  }
  await run(
    "UPDATE citation_audits SET status = 'complete', score = ?, result = ?, credits = ?, completed_at = ? WHERE id = ?",
    result.consistency_score,
    JSON.stringify(result),
    d.credits_charged ?? credits,
    now(),
    id,
  )
}

export async function startAudit(b: Business): Promise<string> {
  const id = newId("cit")
  await run("INSERT INTO citation_audits (id, business_id, status, created_at) VALUES (?, ?, 'running', ?)", id, b.id, now())
  try {
    // A short wait: quick audits come straight back, long ones become a job.
    const res = await citationAudit({
      business_name: b.name,
      address: b.address!,
      phone: b.phone!,
      ...(b.website && { website: b.website }),
      wait_seconds: 20,
    })
    if (res.data.job_id && res.data.status === "running") {
      await run("UPDATE citation_audits SET job_id = ?, credits = ? WHERE id = ?", res.data.job_id, res.credits_used ?? 0, id)
    } else {
      await store(id, res.data, res.credits_used ?? 0)
    }
  } catch (err) {
    await run(
      "UPDATE citation_audits SET status = 'failed', error = ?, completed_at = ? WHERE id = ?",
      err instanceof Error ? err.message : "Couldn't reach Local SEO Data.",
      now(),
      id,
    )
  }
  return id
}

/** Collect a running audit. Free. */
export async function advanceAudit(a: AuditRow): Promise<AuditRow["status"]> {
  if (a.status !== "running" || !a.job_id) return a.status
  try {
    const res = await citationStatus(a.job_id)
    if (res.data.status === "running" || res.data.status === "pending") return "running"
    if (res.data.status === "failed") {
      await run("UPDATE citation_audits SET status = 'failed', error = ?, completed_at = ? WHERE id = ?", res.data.error ?? "The audit failed.", now(), a.id)
      return "failed"
    }
    await store(a.id, res.data, a.credits)
    return "complete"
  } catch (err) {
    if (err instanceof LsdError && err.status === 404) {
      await run("UPDATE citation_audits SET status = 'failed', error = ?, completed_at = ? WHERE id = ?", "The audit could not be found.", now(), a.id)
      return "failed"
    }
    return "running"
  }
}

export async function latestAudit(businessId: string): Promise<AuditRow | undefined> {
  return one<AuditRow>("SELECT * FROM citation_audits WHERE business_id = ? ORDER BY created_at DESC LIMIT 1", businessId)
}

export async function latestCompleteAudit(businessId: string): Promise<(AuditRow & { parsed: AuditResult }) | undefined> {
  const a = await one<AuditRow>(
    "SELECT * FROM citation_audits WHERE business_id = ? AND status = 'complete' ORDER BY completed_at DESC LIMIT 1",
    businessId,
  )
  return a?.result ? { ...a, parsed: JSON.parse(a.result) as AuditResult } : undefined
}

export async function auditScores(businessId: string): Promise<{ at: string; score: number }[]> {
  const rows = await all<{ completed_at: string; score: number | null }>(
    "SELECT completed_at, score FROM citation_audits WHERE business_id = ? AND status = 'complete' ORDER BY completed_at",
    businessId,
  )
  return rows.filter((r) => r.score !== null).map((r) => ({ at: r.completed_at, score: r.score! }))
}
