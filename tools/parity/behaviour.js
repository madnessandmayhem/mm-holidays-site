// Checks that things which happen over time or on interaction are the same in
// both sites: the menu, slideshow, hover styles and what the form sends.
//
//   node tools/parity/behaviour.js <gatsby build> <astro build>
// Both builds must have booking open.
const { chromium } = require("playwright")
const serve = require("./server")

const PORT = 9100
const ORIGIN = `http://localhost:${PORT}`

const observe = async (browser, build) => {
  const server = await serve(build, PORT)
  const seen = {}
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  })
  await context.route("**/*", r =>
    r.request().url().startsWith(ORIGIN) ? r.continue() : r.abort(),
  )
  const page = await context.newPage()
  const errors = []
  page.on("pageerror", e => errors.push(e.message.slice(0, 80)))

  const style = (locator, property) =>
    locator.evaluate((el, p) => getComputedStyle(el)[p], property)

  await page.goto(ORIGIN + "/")
  await page.waitForLoadState("networkidle")
  // Which hero picture is showing, sampled half way between changes.
  const showing = () =>
    page.evaluate(() => {
      const slides = [
        ...document.querySelectorAll(
          'img[alt="The M+M site and available activities."]:not([aria-hidden])',
        ),
      ].filter(img => !img.closest("noscript"))
      return slides.findIndex(img => {
        for (let e = img.parentElement; e; e = e.parentElement) {
          if (getComputedStyle(e).opacity === "0") return false
        }
        return true
      })
    })
  seen.slideshow = []
  await page.waitForTimeout(1500)
  for (let i = 0; i < 5; i++) {
    seen.slideshow.push(await showing())
    await page.waitForTimeout(3000)
  }

  const nav = page.locator("nav a", { hasText: "Contact" })
  await nav.hover()
  seen.navHover = await style(nav, "textDecorationLine")
  const book = page.getByRole("link", { name: "Book now" }).first()
  await book.hover()
  await page.waitForTimeout(600)
  seen.bookHover = await style(book, "backgroundColor")

  await page.setViewportSize({ width: 400, height: 900 })
  const menu = page.getByRole("button", { name: "Menu" })
  const mobileLinks = () => page.getByRole("link", { name: /Age 9-11/ }).count()
  await menu.click()
  seen.menuOpen = await mobileLinks()
  await menu.click()
  seen.menuClosed = await page
    .getByRole("link", { name: /Age 9-11/ })
    .filter({ visible: true })
    .count()
  await page.setViewportSize({ width: 1280, height: 900 })

  // Fill in the form from a saved draft and record what is sent.
  await page.goto(ORIGIN + "/booking")
  await page.locator("button[type=submit]").click()
  await page.waitForTimeout(500)
  await page.evaluate(() => {
    const draft = JSON.parse(localStorage.getItem("bookingform_v1"))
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
    localStorage.setItem("bookingform_v1", JSON.stringify(draft))
  })
  await page.reload()
  await page.waitForLoadState("networkidle")
  const request = page.waitForRequest("**/.netlify/functions/book")
  await page.locator("button[type=submit]").click()
  seen.sent = JSON.parse((await request).postData())
  await page.getByText("Thank you for applying").waitFor()
  seen.heading = await page.locator("h1").first().textContent()
  seen.draftCleared = await page.evaluate(
    () => localStorage.getItem("bookingform_v1") === null,
  )
  await page.getByRole("button", { name: "Book another child" }).click()
  seen.headingAgain = await page.locator("h1").first().textContent()
  seen.parentKept = await page.locator('input[name="parentEmail"]').inputValue()

  await context.close()
  server.close()
  return { seen, errors }
}

const run = async () => {
  const browser = await chromium.launch()
  const before = await observe(browser, process.argv[2])
  const after = await observe(browser, process.argv[3])
  await browser.close()
  let different = 0
  for (const key of Object.keys(before.seen)) {
    const a = JSON.stringify(before.seen[key])
    const b = JSON.stringify(after.seen[key])
    if (a !== b) different++
    console.log(
      a === b ? "same     " : "DIFFERENT",
      key,
      a === b ? "" : `${a} -> ${b}`,
    )
  }
  console.log("values:", JSON.stringify(after.seen).slice(0, 400))
  console.log(
    "page errors before:",
    before.errors.length,
    before.errors.slice(0, 2),
  )
  console.log(
    "page errors after:",
    after.errors.length,
    after.errors.slice(0, 2),
  )
  process.exit(different ? 1 : 0)
}

run()
