"use client"

import { useActionState } from "react"
import { brandingAction } from "../../actions"
import type { Brand } from "@/lib/brand"

export function BrandingForm({ brand }: { brand: Brand }) {
  const [state, action, pending] = useActionState(brandingAction, null)
  return (
    <form action={action} className="mt-4 space-y-4">
      <div>
        <label className="label" htmlFor="brand_name">
          Agency or company name
        </label>
        <input id="brand_name" name="brand_name" className="input" defaultValue={brand.name} placeholder="Acme Marketing" />
      </div>
      <div>
        <label className="label" htmlFor="brand_logo">
          Logo URL
        </label>
        <input id="brand_logo" name="brand_logo" className="input" defaultValue={brand.logo} placeholder="https://…/logo.png" />
      </div>
      <div>
        <label className="label" htmlFor="brand_color">
          Accent colour
        </label>
        <input id="brand_color" name="brand_color" type="color" defaultValue={brand.color} className="h-10 w-20 rounded border border-slate-300" />
      </div>
      <button className="btn" disabled={pending}>
        Save
      </button>
      {state?.ok && <span className="ml-3 text-sm text-emerald-700">{state.ok}</span>}
    </form>
  )
}
