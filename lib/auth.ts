// Sign-in. A deployed rank tracker spends its owner's credits, so it is locked to
// whoever knows its API key: you sign in by pasting the same LSD_API_KEY the
// app runs on. No accounts, no second setting.

import "server-only"
import { createHmac, timingSafeEqual } from "node:crypto"
import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"
import { apiKey } from "./lsd"
import { needsDatabase } from "./db"

const COOKIE = "rank_tracker_session"

function token(key: string): string {
  return createHmac("sha256", key).update("local-rank-tracker:session:v1").digest("base64url")
}

function same(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export async function isSignedIn(): Promise<boolean> {
  const key = apiKey()
  if (!key) return false
  const value = (await cookies()).get(COOKIE)?.value
  return !!value && same(value, token(key))
}

/**
 * DEMO_MODE=true opens the dashboard to anyone, read-only: visitors browse the
 * results, and only someone signed in with the key can change or run anything.
 * That is how the public demo runs.
 */
export function demoMode(): boolean {
  return /^(1|true|yes)$/i.test(process.env.DEMO_MODE ?? "")
}

/** For pages: lets demo visitors in. Returns whether this viewer can edit. */
export async function requireViewer(): Promise<{ canEdit: boolean }> {
  if (!apiKey() || needsDatabase()) redirect("/setup")
  const signedIn = await isSignedIn()
  if (!signedIn && !demoMode()) redirect("/login")
  return { canEdit: signedIn }
}

/** For anything that changes data or spends credits: signed in only. */
export async function requireAuth(): Promise<void> {
  if (!apiKey() || needsDatabase()) redirect("/setup")
  if (!(await isSignedIn())) redirect("/login")
}

export async function signIn(entered: string): Promise<boolean> {
  const key = apiKey()
  if (!key || !same(entered.trim(), key)) return false
  ;(await cookies()).set(COOKIE, token(key), {
    httpOnly: true,
    sameSite: "lax",
    // Docker on http://localhost can't hold a secure cookie; hosted HTTPS does.
    secure: (await headers()).get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  })
  return true
}

export async function signOut(): Promise<void> {
  ;(await cookies()).delete(COOKIE)
}
