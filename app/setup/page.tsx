import { redirect } from "next/navigation"
import { apiKey } from "@/lib/lsd"
import { needsDatabase } from "@/lib/db"

export const dynamic = "force-dynamic"

export default function SetupPage() {
  if (!apiKey()) return <KeyMissing />
  if (needsDatabase()) return <DatabaseMissing />
  redirect("/login")
}

function DatabaseMissing() {
  const netlify = !!process.env.NETLIFY
  return (
    <main className="mx-auto max-w-xl px-4 py-20">
      <p className="eyebrow">Local Rank Tracker</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Connect a database</h1>
      <p className="mt-4 text-slate-600">
        This host can&apos;t keep files between requests, so the rank tracker needs a Postgres database for your clients, scans and
        history. It&apos;s free on the starter tiers and takes a minute.
      </p>
      {netlify ? (
        <ol className="mt-6 list-decimal space-y-2 pl-5 text-slate-700">
          <li>In your site on Netlify, open Extensions → Neon, or run <code>npx netlify db init</code>.</li>
          <li>Redeploy. The rank tracker reads <code>NETLIFY_DATABASE_URL</code> by itself.</li>
        </ol>
      ) : (
        <ol className="mt-6 list-decimal space-y-2 pl-5 text-slate-700">
          <li>In your project on Vercel, open the Storage tab → Create Database → Neon (Postgres).</li>
          <li>Connect it to this project. Vercel adds <code>DATABASE_URL</code> for you.</li>
          <li>Deployments → Redeploy.</li>
        </ol>
      )}
      <p className="mt-6 text-sm text-slate-500">
        Any Postgres works: set <code>DATABASE_URL</code> to its connection string and redeploy.
      </p>
    </main>
  )
}

function KeyMissing() {
  return (
    <main className="mx-auto max-w-xl px-4 py-20">
      <p className="eyebrow">Local Rank Tracker</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">One setting left: your API key</h1>
      <p className="mt-4 text-slate-600">
        The rank tracker runs on a Local SEO Data API key. Add it as an environment variable named{" "}
        <code className="rounded bg-slate-200 px-1.5 py-0.5 text-sm">LSD_API_KEY</code> in your host&apos;s settings,
        then redeploy.
      </p>
      <ol className="mt-6 list-decimal space-y-2 pl-5 text-slate-700">
        <li>
          Get a key at{" "}
          <a className="font-semibold text-brand hover:underline" href="https://localseodata.com/signup">
            localseodata.com/signup
          </a>
          . New accounts get 400 free credits, enough for eight 5x5 keyword scans.
        </li>
        <li>
          Vercel, Netlify or Render: Settings → Environment variables → add <code>LSD_API_KEY</code>, then redeploy.
        </li>
        <li>
          Docker: <code>docker run -e LSD_API_KEY=sk_live_… -p 3000:3000 …</code>
        </li>
      </ol>
    </main>
  )
}
