import { fileURLToPath } from "node:url"
import react from "@astrojs/react"
import { defineConfig } from "astro/config"
import { loadEnv } from "vite"

const env = loadEnv("", fileURLToPath(new URL(".", import.meta.url)), "")
const siteUrl = process.env.DEPLOY_URL ?? env.DEPLOY_URL
const gaId = process.env.GOOGLE_ANALYTICS_ID ?? env.GOOGLE_ANALYTICS_ID

// Share links need the real address, so a build must not guess it. Netlify sets
// DEPLOY_URL itself.
if (siteUrl == null && process.argv.includes("build")) {
  throw new Error("Could not find envvar with name 'DEPLOY_URL'")
}
const deployUrl = siteUrl ?? "http://localhost:9000"

export default defineConfig({
  site: deployUrl,
  publicDir: "./static",
  integrations: [react()],
  // The stylesheets are small; inlining them saves a request before first paint.
  build: { inlineStylesheets: "always" },
  // Fetch linked pages ahead of time, so navigation is quick.
  prefetch: { prefetchAll: true, defaultStrategy: "viewport" },
  vite: {
    define: {
      __DEPLOY_URL__: JSON.stringify(deployUrl),
      __GA_ID__: JSON.stringify(gaId ?? null),
    },
    server: {
      proxy: { "/.netlify/functions": "http://localhost:9999" },
    },
  },
})
