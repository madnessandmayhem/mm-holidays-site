// Compares how quickly the two sites load, cold cache, on a throttled
// connection and CPU. Both are served the same way (HTTP/2, Brotli).
//
//   node tools/parity/speed.js <gatsby build> <astro build> [runs]
const fs = require("fs")
const os = require("os")
const path = require("path")
const http2 = require("http2")
const zlib = require("zlib")
const { execFileSync } = require("child_process")
const { chromium } = require("playwright")

const [, , gatsby, astro, runs = "5"] = process.argv
const PORT = 9200
const ORIGIN = `https://localhost:${PORT}`

// The two profiles Lighthouse uses.
const PROFILES = {
  phone: {
    viewport: { width: 412, height: 823 },
    deviceScaleFactor: 1.75,
    latency: 150,
    mbps: 1.6,
    cpu: 4,
  },
  desktop: {
    viewport: { width: 1350, height: 940 },
    deviceScaleFactor: 1,
    latency: 40,
    mbps: 10,
    cpu: 1,
  },
}
const PAGES = ["/", "/mayhem", "/about", "/booking?preview"]

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "application/javascript",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
}

const certificate = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cert-"))
  const key = path.join(dir, "key.pem")
  const cert = path.join(dir, "cert.pem")
  execFileSync(
    "openssl",
    `req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=localhost -keyout ${key} -out ${cert}`.split(
      " ",
    ),
    { stdio: "ignore" },
  )
  return { key: fs.readFileSync(key), cert: fs.readFileSync(cert) }
}

const compressed = new Map()
const serve = (root, tls) => {
  const server = http2.createSecureServer(tls, (req, res) => {
    let file = path.join(root, decodeURIComponent(req.url.split("?")[0]))
    if (fs.existsSync(file) && fs.statSync(file).isDirectory())
      file = path.join(file, "index.html")
    if (!fs.existsSync(file)) {
      res.writeHead(404)
      return res.end()
    }
    const type = TYPES[path.extname(file).toLowerCase()] || "text/plain"
    const headers = { "content-type": type }
    let body = fs.readFileSync(file)
    if (/text|javascript|json|svg/.test(type)) {
      if (!compressed.has(file))
        compressed.set(file, zlib.brotliCompressSync(body))
      body = compressed.get(file)
      headers["content-encoding"] = "br"
    }
    res.writeHead(200, headers)
    res.end(body)
  })
  return new Promise(resolve => server.listen(PORT, () => resolve(server)))
}

const collect = () => {
  window.__m = { lcp: 0, cls: 0, blocking: 0 }
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) window.__m.lcp = e.startTime
  }).observe({ type: "largest-contentful-paint", buffered: true })
  new PerformanceObserver(list => {
    for (const e of list.getEntries())
      if (!e.hadRecentInput) window.__m.cls += e.value
  }).observe({ type: "layout-shift", buffered: true })
  new PerformanceObserver(list => {
    for (const e of list.getEntries())
      window.__m.blocking += Math.max(0, e.duration - 50)
  }).observe({ type: "longtask", buffered: true })
}

const load = async (browser, url, profile) => {
  const context = await browser.newContext({
    viewport: profile.viewport,
    deviceScaleFactor: profile.deviceScaleFactor,
    ignoreHTTPSErrors: true,
  })
  // Fonts, video and analytics are the same for both and are left out.
  await context.route(/^https:\/\/(?!localhost)/, r => r.abort())
  await context.addInitScript(collect)
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send("Network.enable")
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true })
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: profile.latency,
    downloadThroughput: (profile.mbps * 1e6) / 8,
    uploadThroughput: (0.75 * 1e6) / 8,
  })
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpu })

  const bytes = { total: 0, js: 0, images: 0, requests: 0 }
  const types = new Map()
  cdp.on("Network.responseReceived", e => types.set(e.requestId, e.type))
  cdp.on("Network.loadingFinished", e => {
    bytes.requests++
    bytes.total += e.encodedDataLength
    if (types.get(e.requestId) === "Script") bytes.js += e.encodedDataLength
    if (types.get(e.requestId) === "Image") bytes.images += e.encodedDataLength
  })

  await page.goto(ORIGIN + url, { waitUntil: "load", timeout: 120000 })
  const loaded = await page.evaluate(
    () => performance.getEntriesByType("navigation")[0].loadEventStart,
  )
  // For the booking page, also time how long until the form can be used.
  let form
  if (url.startsWith("/booking")) {
    await page.locator("button[type=submit]").waitFor({ timeout: 60000 })
    form = await page.evaluate(() => performance.now())
  }
  await page.waitForLoadState("networkidle", { timeout: 120000 })
  await page.waitForTimeout(500)
  const measured = await page.evaluate(() => ({
    ...window.__m,
    fcp: performance.getEntriesByName("first-contentful-paint")[0].startTime,
  }))
  // When the biggest picture on the first screen arrived at full quality.
  const photo = await page.evaluate(() => {
    const area = img => {
      const r = img.getBoundingClientRect()
      const w = Math.min(r.right, innerWidth) - Math.max(r.left, 0)
      const h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)
      return Math.max(w, 0) * Math.max(h, 0)
    }
    // Ties (stacked slides) go to the first, which is the one on top at load.
    const [main] = [...document.images]
      .filter(i => i.currentSrc.startsWith("https:") && area(i) > 40000)
      .sort((a, b) => area(b) - area(a))
    return main && performance.getEntriesByName(main.currentSrc)[0].responseEnd
  })
  await context.close()
  return { ...measured, photo, load: loaded, form, ...bytes }
}

const median = values => values.sort((a, b) => a - b)[values.length >> 1]

const run = async () => {
  const tls = certificate()
  const browser = await chromium.launch()
  const results = {}
  for (const [site, root] of Object.entries({ gatsby, astro })) {
    const server = await serve(root, tls)
    for (const [device, profile] of Object.entries(PROFILES))
      for (const url of PAGES) {
        const samples = []
        for (let i = 0; i < Number(runs); i++)
          samples.push(await load(browser, url, profile))
        const summary = {}
        for (const key of Object.keys(samples[0]))
          if (samples[0][key] !== undefined)
            summary[key] = median(samples.map(s => s[key]))
        results[`${device} ${url} ${site}`] = summary
      }
    server.closeAllConnections?.()
    server.close()
  }
  await browser.close()

  const seconds = v => (v === undefined ? "-" : (v / 1000).toFixed(2))
  const kb = v => Math.round(v / 1000)
  console.log(
    "device  page             site    FCP   LCP photo   load  form  block(ms) CLS    reqs  total kB  JS kB  image kB",
  )
  for (const device of Object.keys(PROFILES))
    for (const url of PAGES)
      for (const site of ["gatsby", "astro"]) {
        const r = results[`${device} ${url} ${site}`]
        console.log(
          [
            device.padEnd(7),
            url.padEnd(16),
            site.padEnd(6),
            seconds(r.fcp).padStart(5),
            seconds(r.lcp).padStart(5),
            seconds(r.photo).padStart(5),
            seconds(r.load).padStart(6),
            seconds(r.form).padStart(5),
            String(Math.round(r.blocking)).padStart(9),
            r.cls.toFixed(3),
            String(r.requests).padStart(5),
            String(kb(r.total)).padStart(9),
            String(kb(r.js)).padStart(6),
            String(kb(r.images)).padStart(9),
          ].join(" "),
        )
      }
}

run()
