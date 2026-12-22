import rehypeExternalLinks from "rehype-external-links"
import rehypeStringify from "rehype-stringify"
import remarkGfm from "remark-gfm"
import remarkParse from "remark-parse"
import remarkRehype from "remark-rehype"
import { unified } from "unified"

// Matches what the Gatsby site did: GitHub-flavoured Markdown, raw HTML kept,
// no "smart" punctuation, and external links opening in a new tab.
const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypeExternalLinks, {
    target: "_blank",
    rel: ["nofollow", "noopener", "noreferrer"],
    protocols: ["http", "https", "mailto"],
  })
  .use(rehypeStringify, { allowDangerousHtml: true })

export const renderMarkdown = (markdown: string | undefined): string =>
  String(processor.processSync(markdown ?? ""))
