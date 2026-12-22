import { defineCollection, type SchemaContext } from "astro:content"
import { glob } from "astro/loaders"
import { z } from "astro/zod"

const base = "../src/content"

const page = ({ image }: SchemaContext) =>
  z.object({
    path: z.string(),
    title: z.string(),
    description: z.string(),
    template: z.literal("CAMP_PROFILE").optional(),
    ages: z.string().optional(),
    price: z.string().optional(),
    hero: image().optional(),
    heroAltText: z.string().optional(),
    theme: z.enum(["light", "dark"]).optional(),
  })

export const collections = {
  pages: defineCollection({
    loader: glob({ base, pattern: ["*.md", "!booking-prompt.md"] }),
    schema: page,
  }),
  about: defineCollection({
    loader: glob({ base, pattern: "about/*.md" }),
    schema: z.object({ title: z.string(), order: z.number() }),
  }),
  homeSections: defineCollection({
    loader: glob({ base, pattern: "home/sections/*.md" }),
    schema: ({ image }) =>
      z.object({
        order: z.number(),
        title: z.string(),
        subtitle: z.string(),
        image: image(),
        imageAltText: z.string(),
      }),
  }),
  snippets: defineCollection({
    loader: glob({
      base,
      pattern: ["booking-prompt.md", "booking/intro.md", "home/intro.md"],
      generateId: ({ entry }) => entry.replace(/\.md$/, ""),
    }),
    schema: z.object({
      header: z.string().optional(),
      description: z.string().optional(),
      path: z.string().optional(),
    }),
  }),
}
