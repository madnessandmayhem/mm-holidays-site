// Captures every page of a built site: screenshots, visible text and images
// with their position and style, and <head> metadata.
//
//   node tools/parity/capture.js <build dir> <output dir> <open|closed>
const fs = require("fs")
const path = require("path")
const { execFileSync } = require("child_process")
const { chromium } = require("playwright")
const serve = require("./server")

const [, , buildDir, outDir, bookingState, only] = process.argv
const PORT = 9000
const ORIGIN = `http://localhost:${PORT}`

// Either side of each breakpoint (500, 700, 1000), plus phones and desktops.
const WIDTHS = only
  ? only.split(",").map(Number)
  : [360, 499, 500, 501, 699, 700, 701, 999, 1000, 1001, 1280, 1920]
const PAGES = [
  "/",
  "/about",
  "/booking",
  "/max",
  "/madness",
  "/mayhem",
  "/bursary",
  "/contact",
  "/faith",
  "/get-involved",
  "/privacy",
  "/safeguarding",
  "/terms-and-conditions",
  "/404.html",
  "/no-such-page",
]

const slug = url =>
  url.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "home"

const fontCache = new Map()
const fetchFont = url => {
  if (!fontCache.has(url)) {
    const body = execFileSync(
      "curl",
      ["-sSfL", "-A", "Mozilla/5.0 (X11; Linux x86_64) Chrome/130", url],
      { maxBuffer: 1e7 },
    )
    fontCache.set(url, body)
  }
  return fontCache.get(url)
}

const route = async r => {
  const url = r.request().url()
  if (url.startsWith(ORIGIN) || url.startsWith("data:")) return r.continue()
  if (/fonts\.(googleapis|gstatic)\.com/.test(url)) {
    return r.fulfill({
      body: fetchFont(url),
      contentType: url.includes("googleapis") ? "text/css" : "font/woff2",
      headers: { "access-control-allow-origin": "*" },
    })
  }
  return r.abort()
}

// Lets the capture step the homepage slideshow by hand.
const controlSlideshow = () => {
  window.__ticks = []
  const real = window.setInterval
  window.setInterval = (fn, ms, ...rest) => {
    if (ms === 3000) {
      window.__ticks.push(fn)
      return 0
    }
    return real(fn, ms, ...rest)
  }
}

const settle = async page => {
  await page.waitForLoadState("networkidle")
  await page.addStyleTag({
    content: `*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}
      iframe{visibility:hidden!important}
      [data-placeholder-image]{opacity:0!important}
      [data-main-image]{opacity:1!important}`,
  })
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight + 2000; y += 400) {
      window.scrollTo(0, y)
      document.querySelector("#___gatsby,body").scrollTop = y
      await new Promise(r => setTimeout(r, 15))
    }
    window.scrollTo(0, 0)
    await Promise.all(
      [...document.images].map(img =>
        img.complete
          ? null
          : new Promise(r => {
              img.addEventListener("load", r)
              img.addEventListener("error", r)
              // Pictures in hidden elements never load.
              setTimeout(r, img.getClientRects().length ? 8000 : 0)
            }),
      ),
    )
    await document.fonts.ready
  })
  await page.waitForLoadState("networkidle")
  await page.waitForTimeout(150)
}

const describe = () => {
  const round = n => Math.round(n * 2) / 2
  const box = r => [
    round(r.left + scrollX),
    round(r.top + scrollY),
    round(r.width),
    round(r.height),
  ]
  const visible = el => {
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e)
      if (
        s.display === "none" ||
        s.visibility === "hidden" ||
        s.opacity === "0"
      )
        return false
    }
    return true
  }
  const paint = el => {
    let background = ""
    let shadow = ""
    for (let e = el; e && !background; e = e.parentElement) {
      const s = getComputedStyle(e)
      if (s.backgroundImage !== "none" && !s.backgroundImage.startsWith("url"))
        background = s.backgroundImage
      else if (s.backgroundColor !== "rgba(0, 0, 0, 0)")
        background = s.backgroundColor
    }
    shadow = getComputedStyle(el).textShadow
    return { background, shadow }
  }
  const items = []
  // One entry per element with text of its own, however many text nodes the
  // framework happened to split that text into.
  for (const el of document.body.querySelectorAll("*")) {
    if (el.closest("script,style,noscript")) continue
    const nodes = [...el.childNodes].filter(n => n.nodeType === Node.TEXT_NODE)
    const text = nodes
      .map(n => n.textContent)
      .join("")
      .replace(/\s+/g, " ")
      .trim()
    if (!text || !visible(el)) continue
    const rects = nodes.flatMap(n => {
      const range = document.createRange()
      range.selectNodeContents(n)
      return [...range.getClientRects()].filter(r => r.width > 1)
    })
    if (!rects.length) continue
    const left = Math.min(...rects.map(r => r.left))
    const top = Math.min(...rects.map(r => r.top))
    const right = Math.max(...rects.map(r => r.right))
    const bottom = Math.max(...rects.map(r => r.bottom))
    const s = getComputedStyle(el)
    items.push({
      text,
      box: box({ left, top, width: right - left, height: bottom - top }),
      font: `${s.fontStyle} ${s.fontWeight} ${s.fontSize}/${
        s.lineHeight
      } ${s.fontFamily.replace(/["']/g, "")}`,
      color: s.color,
      spacing: s.letterSpacing,
      transform: s.textTransform,
      decoration: s.textDecorationLine,
      ...paint(el),
    })
  }
  document
    .querySelectorAll(
      "img,iframe,input,select,textarea,button,hr,footer,table,th,td,a",
    )
    .forEach(el => {
      if (el.closest("noscript") || el.getAttribute("aria-hidden") === "true")
        return
      const s = getComputedStyle(el)
      const tag = el.tagName.toLowerCase()
      // Images fade with the slideshow, so describe them even when faded out.
      if (tag !== "img" && !visible(el)) return
      if (!el.getClientRects().length) return
      items.push({
        tag,
        name: el.getAttribute("alt") || el.getAttribute("name") || "",
        href: el.getAttribute("href"),
        target: el.getAttribute("target"),
        rel: el.getAttribute("rel"),
        box: box(el.getBoundingClientRect()),
        border: `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor} ${s.borderRadius}`,
        background: s.backgroundColor,
        shadow: s.boxShadow,
        fit: tag === "img" ? `${s.objectFit} ${s.objectPosition}` : undefined,
      })
    })
  const head = [...document.head.querySelectorAll("title,meta,link")]
    .map(el => {
      if (el.tagName === "TITLE") return `title ${el.textContent}`
      if (el.tagName === "META") {
        const key = el.getAttribute("name") || el.getAttribute("property")
        if (!key || key === "generator") return null
        return `meta ${key} ${el.getAttribute("content")}`
      }
      const rel = el.getAttribute("rel")
      if (
        ["stylesheet", "preload", "modulepreload", "sitemap"].includes(rel) &&
        !el.href.includes("fonts.googleapis")
      )
        return null
      if (["preconnect", "dns-prefetch"].includes(rel)) return null
      return `link ${rel} ${el.getAttribute("sizes") || ""} ${el.getAttribute(
        "href",
      )}`
    })
    .filter(Boolean)
  return {
    head,
    items,
    size: [document.documentElement.scrollWidth, document.body.scrollHeight],
  }
}

const snapshot = async (page, name) => {
  // The layout can scroll inside the page, so grow the viewport to fit it.
  // Clicking scrolls the page's inner container; measure from the top.
  await page.evaluate(() =>
    document.querySelectorAll("*").forEach(el => (el.scrollTop = 0)),
  )
  const viewport = page.viewportSize()
  const height = await page.evaluate(() =>
    Math.max(
      document.documentElement.scrollHeight,
      ...[...document.querySelectorAll("footer")].map(f =>
        Math.ceil(f.getBoundingClientRect().bottom + scrollY),
      ),
    ),
  )
  await page.setViewportSize({ width: viewport.width, height })
  // Make sure every visible picture has arrived and been decoded.
  await page.evaluate(() =>
    Promise.all(
      [...document.images]
        .filter(img => img.getClientRects().length)
        .map(img => {
          img.loading = "eager"
          const timeout = new Promise(r => setTimeout(r, 10000))
          return Promise.race([img.decode().catch(() => {}), timeout])
        }),
    ),
  )
  await page.waitForLoadState("networkidle")
  await page.waitForTimeout(150)
  const data = await page.evaluate(describe)
  await page.screenshot({
    path: path.join(outDir, `${name}.full.png`),
    fullPage: true,
  })
  const hide = await page.addStyleTag({
    content:
      "html body img:not(#_){opacity:0!important} .picture{background-image:none!important}",
  })
  await page.screenshot({
    path: path.join(outDir, `${name}.layout.png`),
    fullPage: true,
  })
  await hide.evaluate(el => el.remove())
  fs.writeFileSync(
    path.join(outDir, `${name}.json`),
    JSON.stringify({ viewport, height, ...data }, null, 1),
  )
  await page.setViewportSize(viewport)
}

const run = async () => {
  fs.mkdirSync(outDir, { recursive: true })
  const server = await serve(buildDir, PORT)
  const browser = await chromium.launch()

  const open = async (width, url, storage) => {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
    })
    await context.route("**/*", route)
    await context.addInitScript(controlSlideshow)
    if (storage)
      await context.addInitScript(value => {
        if (!sessionStorage.getItem("seeded")) {
          localStorage.setItem("bookingform_v1", value)
          sessionStorage.setItem("seeded", "1")
        }
      }, storage)
    const page = await context.newPage()
    page.on("pageerror", e => console.error(`${url} @${width}: ${e.message}`))
    await page.goto(ORIGIN + url)
    await settle(page)
    return page
  }
  const done = page => page.context().close()

  const formUrl = bookingState === "open" ? "/booking" : "/booking?preview"
  const urls = bookingState === "open" ? PAGES : [...PAGES, "/booking?preview"]

  const jobs = []
  for (const width of WIDTHS) {
    for (const url of urls) {
      jobs.push(async () => {
        const page = await open(width, url)
        await snapshot(page, `${slug(url)}@${width}`)
        await done(page)
      })
    }

    // The mobile menu only exists below 700px.
    if (width < 700)
      for (const url of ["/", "/mayhem", "/faith"])
        jobs.push(async () => {
          const page = await open(width, url)
          await page.getByRole("button", { name: "Menu" }).click()
          await page.waitForTimeout(100)
          await snapshot(page, `${slug(url)}-menu@${width}`)
          await done(page)
        })

    jobs.push(async () => {
      let page = await open(width, formUrl)
      await page.locator("button[type=submit]").click()
      await page.waitForTimeout(500)
      await snapshot(page, `booking-errors@${width}`)
      const draft = JSON.parse(
        await page.evaluate(() => localStorage.getItem("bookingform_v1")),
      )
      await done(page)
      for (const [key, value] of Object.entries(draft)) {
        if (value === "") draft[key] = "Test"
        else if (value === false || value === null) draft[key] = true
      }
      Object.assign(draft, {
        childDobDay: "05",
        childDobMonth: "05",
        childDobYear: "2012",
        parentEmail: "parent@example.com",
        childEmail: "child@example.com",
      })
      page = await open(width, formUrl, JSON.stringify(draft))
      await snapshot(page, `booking-filled@${width}`)
      await page.locator("button[type=submit]").click()
      await page
        .getByText("Thank you for applying")
        .waitFor({ timeout: 8000 })
        .catch(() => console.error(`no thank-you screen @${width}`))
      await page.waitForTimeout(300)
      await snapshot(page, `booking-thanks@${width}`)
      await page.getByRole("button", { name: "Book another child" }).click()
      await page.waitForTimeout(500)
      await snapshot(page, `booking-another@${width}`)
      await done(page)
    })

    jobs.push(async () => {
      const page = await open(width, "/")
      for (const slide of [2, 3, 4]) {
        await page.evaluate(() => window.__ticks.forEach(tick => tick()))
        await page.waitForTimeout(200)
        await snapshot(page, `home-slide${slide}@${width}`)
      }
      await done(page)
    })
  }

  let failures = 0
  const worker = async () => {
    while (jobs.length) {
      const job = jobs.shift()
      try {
        await job()
      } catch (e) {
        failures++
        console.error(e.message.split("\n")[0])
      }
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()])
  await browser.close()
  server.close()
  console.log(`captured into ${outDir}; ${failures} failed`)
  process.exit(failures ? 1 : 0)
}

run()
