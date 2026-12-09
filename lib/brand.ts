import "server-only"
import { getSetting } from "./db"

export interface Brand {
  name: string
  logo: string
  color: string
}

/** White-label settings for reports: an agency's name, logo and colour. */
export async function getBrand(): Promise<Brand> {
  const [name, logo, color] = await Promise.all([getSetting("brand_name"), getSetting("brand_logo"), getSetting("brand_color")])
  return { name: name ?? "", logo: logo ?? "", color: color || "#2563eb" }
}
