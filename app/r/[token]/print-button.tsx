"use client"

export function PrintButton() {
  return (
    <button className="btn-ghost no-print" onClick={() => window.print()}>
      Save as PDF
    </button>
  )
}
