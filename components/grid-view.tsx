// A grid on the street map when its centre is known, otherwise as a plain
// heatmap (a scan stored before the centre was found).

import { Heatmap } from "./heatmap"
import { GeogridMap, type TileConfig } from "./geogrid-map"
import { mapPoints, parseGrid } from "@/lib/grid"

export function GridView({
  scan,
  tiles,
  height = 420,
  interactive = true,
}: {
  scan: { grid: string | null; center_lat: number | null; center_lng: number | null; radius_miles: number; keyword: string }
  tiles: TileConfig
  height?: number
  interactive?: boolean
}) {
  const grid = parseGrid(scan.grid)
  const center = scan.center_lat !== null && scan.center_lng !== null ? { lat: scan.center_lat, lng: scan.center_lng } : null
  const points = mapPoints(grid, center, scan.radius_miles)
  if (points && center) {
    return <GeogridMap points={points} center={center} tiles={tiles} height={height} interactive={interactive} label={`Ranks for "${scan.keyword}" on a map`} />
  }
  return <Heatmap grid={grid} size={Math.min(height, 360)} label={`Ranks for "${scan.keyword}"`} />
}
