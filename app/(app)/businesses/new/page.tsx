import { requireAuth } from "@/lib/auth"
import { NewBusinessForm } from "@/components/forms"

export default async function NewBusinessPage() {
  await requireAuth()
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold tracking-tight">Add a business</h1>
      <p className="mt-2 text-slate-600">
        We find its Google listing first, so every scan tracks that exact business, not one with a similar name.
      </p>
      <NewBusinessForm />
    </div>
  )
}
