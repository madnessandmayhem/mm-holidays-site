import { fileURLToPath } from "node:url"
import react from "@astrojs/react"
import { defineConfig } from "astro/config"
import { loadEnv } from "vite"

const env = loadEnv("", fileURLToPath(new URL("..", import.meta.url)), "")
const deployUrl = process.env.DEPLOY_URL ?? env.DEPLOY_URL
const gaId = process.env.GOOGLE_ANALYTICS_ID ?? env.GOOGLE_ANALYTICS_ID

if (deployUrl == null) {
  throw new Error("Could not find envvar with name 'DEPLOY_URL'")
}

// Content, images, constants and the booking form are shared with the Gatsby
// site in ../src while the two live side by side.
export default defineConfig({
  site: deployUrl,
  publicDir: "../static",
  integrations: [react()],
  // The stylesheets are small; inlining them saves a request before first paint.
  build: { inlineStylesheets: "always" },
  // Gatsby fetched linked pages ahead of time; this keeps navigation as quick.
  prefetch: { prefetchAll: true, defaultStrategy: "viewport" },
  vite: {
    define: {
      __DEPLOY_URL__: JSON.stringify(deployUrl),
      __GA_ID__: JSON.stringify(gaId ?? null),
    },
    resolve: {
      // Files in ../src must use this project's copy of these packages.
      dedupe: [
        "react",
        "react-dom",
        "styled-components",
        "formik",
        "date-fns",
        "unfetch",
        "@sentry/browser",
      ],
    },
    server: {
      fs: { allow: [".."] },
      proxy: { "/.netlify/functions": "http://localhost:9999" },
    },
  },
})
