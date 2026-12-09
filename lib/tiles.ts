import "server-only"
import type { TileConfig } from "@/components/geogrid-map"

/** OpenStreetMap's own tiles by default. They are free for light use under
 *  OSM's tile policy (https://operations.osmfoundation.org/policies/tiles/);
 *  for an agency dashboard opened all day, point MAP_TILE_URL at a tile
 *  provider (MapTiler, Stadia, Carto, Thunderforest or your own server). */
export function tileConfig(): TileConfig {
  return {
    url: process.env.MAP_TILE_URL?.trim() || "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      process.env.MAP_TILE_ATTRIBUTION?.trim() ||
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }
}
