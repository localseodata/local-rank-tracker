import { NextResponse } from "next/server"
import { isSignedIn } from "@/lib/auth"
import { getBusiness } from "@/lib/businesses"
import { advanceScans } from "@/lib/scans"
import { advanceAudit, latestAudit } from "@/lib/citations"

export const dynamic = "force-dynamic"
export const maxDuration = 60

/** One step: submit queued scans, collect finished scans and the citation audit. */
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isSignedIn())) return NextResponse.json({ error: "Sign in first." }, { status: 401 })
  const b = await getBusiness((await params).id)
  if (!b) return NextResponse.json({ error: "Business not found." }, { status: 404 })
  const scans = await advanceScans(b)
  const a = await latestAudit(b.id)
  const audit = a ? await advanceAudit(a) : null
  return NextResponse.json({ scans, audit })
}
