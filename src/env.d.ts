declare const __DEPLOY_URL__: string
declare const __GA_ID__: string | null

// Astro's own declarations only cover lower-case extensions.
declare module "*.JPG" {
  const image: import("astro").ImageMetadata
  export default image
}
