import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "Local Rank Tracker",
  description: "Geogrid rank tracking on a map, review alerts, citation health and white-label client reports for local businesses.",
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
