import type { NextConfig } from "next"

const config: NextConfig = {
  // The Docker image runs the standalone server.
  output: "standalone",
  serverExternalPackages: ["better-sqlite3"],
}

export default config
