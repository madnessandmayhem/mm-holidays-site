import type { ImageMetadata } from "astro"
import { getImage } from "astro:assets"

/** The 1200x630 picture used when a page is shared. */
export const socialImage = async (src: ImageMetadata): Promise<string> => {
  const image = await getImage({
    src,
    width: 1200,
    height: 630,
    fit: "cover",
    position: "attention",
    format: "jpg",
    quality: 75,
  })
  return image.src
}
