"use client"

import { useActionState } from "react"
import { loginAction } from "../actions"

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null)
  return (
    <form action={action} className="mt-6 space-y-3">
      <input name="key" type="password" autoComplete="off" placeholder="sk_live_…" className="input" required />
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>
        {pending ? "Checking…" : "Sign in"}
      </button>
    </form>
  )
}
