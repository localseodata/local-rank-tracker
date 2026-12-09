"use client"

// The grid on a real street map: one marker per grid point, numbered with the
// business's Google Maps rank from there, over OpenStreetMap tiles (or any
// tile server set in MAP_TILE_URL). Leaflet is loaded in the browser only.

import "leaflet/dist/leaflet.css"
import { useEffect, useRef } from "react"
import type { Map as LeafletMap } from "leaflet"
import { BAND_COLOR, rankBand, rankLabel, type LatLng, type MapPoint } from "@/lib/grid"

export interface TileConfig {
  url: string
  attribution: string
}

export function GeogridMap({
  points,
  center,
  tiles,
  height = 420,
  label,
  interactive = true,
}: {
  points: MapPoint[]
  center: LatLng
  tiles: TileConfig
  height?: number
  label?: string
  /** False for reports: no zoom buttons or panning, so it prints as a picture. */
  interactive?: boolean
}) {
  const el = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let map: LeafletMap | undefined
    let cancelled = false
    ;(async () => {
      const L = (await import("leaflet")).default
      if (cancelled || !el.current) return
      map = L.map(el.current, {
        scrollWheelZoom: false,
        attributionControl: true,
        zoomSnap: 0.25,
        zoomControl: interactive,
        dragging: interactive,
        doubleClickZoom: interactive,
        touchZoom: interactive,
        boxZoom: interactive,
        keyboard: interactive,
      })
      L.tileLayer(tiles.url, { attribution: tiles.attribution, maxZoom: 19, crossOrigin: true }).addTo(map)

      const n = Math.round(Math.sqrt(points.length))
      const size = n > 11 ? 20 : n > 7 ? 26 : 32
      for (const p of points) {
        const color = BAND_COLOR[rankBand(p.rank)]
        const icon = L.divIcon({
          className: "",
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
          html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};color:#fff;display:grid;place-items:center;font:700 ${Math.round(size * 0.42)}px/1 ui-sans-serif,system-ui,sans-serif;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.35)">${size >= 24 ? rankLabel(p.rank) : ""}</div>`,
        })
        L.marker([p.lat, p.lng], { icon, keyboard: false })
          .bindTooltip(p.rank > 0 ? `Rank ${p.rank}` : "Not in the top 20", { direction: "top" })
          .addTo(map)
      }
      // The business itself, under the centre point.
      L.circleMarker([center.lat, center.lng], { radius: size / 2 + 5, color: "#0f172a", weight: 2.5, fill: false }).addTo(map)

      const lats = points.map((p) => p.lat)
      const lngs = points.map((p) => p.lng)
      map.fitBounds(
        [
          [Math.min(...lats), Math.min(...lngs)],
          [Math.max(...lats), Math.max(...lngs)],
        ],
        { padding: [size, size] },
      )
    })()
    return () => {
      cancelled = true
      map?.remove()
    }
  }, [points, center, tiles, interactive])

  return (
    <div
      ref={el}
      role="img"
      aria-label={label ?? "Rank at each grid point on a map"}
      className="w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
      style={{ height }}
    />
  )
}
