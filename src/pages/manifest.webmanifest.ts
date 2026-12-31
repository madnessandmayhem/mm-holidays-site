import { ICON_SIZES } from "../lib/icons"

export const GET = () =>
  new Response(
    JSON.stringify({
      name: "M+M Holidays",
      start_url: "/",
      background_color: "#fff",
      theme_color: "#fff",
      display: "browser",
      icons: ICON_SIZES.map(size => ({
        src: `icons/icon-${size}x${size}.png`,
        sizes: `${size}x${size}`,
        type: "image/png",
      })),
    }),
    { headers: { "content-type": "application/manifest+json" } },
  )
