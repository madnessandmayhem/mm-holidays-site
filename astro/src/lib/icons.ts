import path from "node:path"
import sharp from "sharp"

export const ICON_SIZES = [48, 72, 96, 144, 192, 256, 384, 512]

// Astro always builds from the astro/ directory.
const SOURCE = path.resolve("../src/images/logo_black_square.png")

export const icon = async (size: number) =>
  new Response(
    new Uint8Array(
      await sharp(SOURCE)
        .resize(size, size, {
          fit: "contain",
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .png()
        .toBuffer(),
    ),
    { headers: { "content-type": "image/png" } },
  )
