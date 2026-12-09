import { redirect } from "next/navigation"
import { apiKey } from "@/lib/lsd"
import { isSignedIn } from "@/lib/auth"
import { needsDatabase } from "@/lib/db"
import { LoginForm } from "./login-form"

export const dynamic = "force-dynamic"

export default async function LoginPage() {
  if (!apiKey() || needsDatabase()) redirect("/setup")
  if (await isSignedIn()) redirect("/")
  return (
    <main className="mx-auto max-w-md px-4 py-24">
      <p className="eyebrow">Local Rank Tracker</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">Sign in</h1>
      <p className="mt-2 text-sm text-slate-600">
        Paste the Local SEO Data API key this tracker runs on. Only people with the key can run scans on it or see your clients.
      </p>
      <LoginForm />
    </main>
  )
}
