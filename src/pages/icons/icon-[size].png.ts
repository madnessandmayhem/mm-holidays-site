import type { APIRoute } from "astro"
import { icon, ICON_SIZES } from "../../lib/icons"

export const getStaticPaths = () =>
  ICON_SIZES.map(size => ({ params: { size: `${size}x${size}` } }))

export const GET: APIRoute = ({ params }) => icon(parseInt(params.size!, 10))
