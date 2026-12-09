import { getBrand } from "@/lib/brand"
import { databaseUrl } from "@/lib/db"
import { requireAuth } from "@/lib/auth"
import { BrandingForm } from "./form"

export default async function SettingsPage() {
  await requireAuth()
  const brand = await getBrand()
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
      <section className="card">
        <h2 className="text-lg font-semibold">White-label reports</h2>
        <p className="mt-1 text-sm text-slate-500">
          Your name, logo and colour on every client report and on this dashboard. Reports never mention Local SEO Data.
        </p>
        <BrandingForm brand={brand} />
      </section>
      <section className="card text-sm text-slate-600">
        <h2 className="text-lg font-semibold text-slate-900">Storage</h2>
        <p className="mt-1">{databaseUrl() ? "Postgres (from your host)." : "SQLite in the data folder. Mount it as a volume to keep your history."}</p>
      </section>
    </div>
  )
}
