import Link from "next/link"
import { requireViewer } from "@/lib/auth"
import { getBrand } from "@/lib/brand"
import { balance } from "@/lib/lsd"
import { logoutAction } from "../actions"

export const dynamic = "force-dynamic"

const REPO = "https://github.com/localseodata/local-rank-tracker"

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { canEdit } = await requireViewer()
  const [brand, credits] = await Promise.all([getBrand(), canEdit ? balance() : Promise.resolve(null)])
  return (
    <div style={{ ["--color-brand" as string]: brand.color }} className="min-h-screen">
      {!canEdit && (
        <div className="no-print bg-slate-900 px-4 py-2.5 text-center text-sm text-white">
          This is a live demo with real rankings. Browse freely; nothing here can be changed.{" "}
          <a href={REPO} className="font-semibold text-emerald-300 hover:underline">
            Deploy your own free rank tracker →
          </a>
        </div>
      )}
      <header className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            {brand.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brand.logo} alt="" className="h-7 w-auto" />
            ) : (
              <span className="grid h-7 w-7 place-items-center rounded-md bg-brand text-xs font-bold text-white">LR</span>
            )}
            <span>{brand.name || "Local Rank Tracker"}</span>
          </Link>
          <nav className="flex gap-4 text-sm text-slate-600">
            <Link href="/" className="hover:text-slate-900">
              Businesses
            </Link>
            {canEdit && (
              <Link href="/settings" className="hover:text-slate-900">
                Settings
              </Link>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-4 text-sm">
            {credits !== null && (
              <a href="https://localseodata.com/dashboard" className="text-slate-600 hover:text-slate-900" title="Credits left on your key">
                {credits.toLocaleString()} credits
              </a>
            )}
            {canEdit ? (
              <form action={logoutAction}>
                <button className="text-slate-500 hover:text-slate-900">Sign out</button>
              </form>
            ) : (
              <Link href="/login" className="text-slate-500 hover:text-slate-900">
                Owner sign-in
              </Link>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  )
}
