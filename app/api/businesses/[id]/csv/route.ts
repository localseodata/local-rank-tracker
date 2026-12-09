import { NextResponse } from "next/server"
import { demoMode, isSignedIn } from "@/lib/auth"
import { getBusiness } from "@/lib/businesses"
import { allScans } from "@/lib/scans"
import { scansCsv } from "@/lib/csv"

export const dynamic = "force-dynamic"

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isSignedIn()) && !demoMode()) return NextResponse.json({ error: "Sign in first." }, { status: 401 })
  const b = await getBusiness((await params).id)
  if (!b) return NextResponse.json({ error: "Business not found." }, { status: 404 })
  const slug = b.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "business"
  return new NextResponse(scansCsv(await allScans(b.id)), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}-rankings.csv"`,
    },
  })
}
