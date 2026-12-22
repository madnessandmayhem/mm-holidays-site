// Minimal static server for comparing two builds of the site.
const http = require("http")
const fs = require("fs")
const path = require("path")

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "application/javascript",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
}

module.exports = (root, port) => {
  const server = http.createServer((req, res) => {
    if (req.url.startsWith("/.netlify/functions/")) {
      res.writeHead(200)
      return res.end("OK")
    }
    let file = path.join(root, decodeURIComponent(req.url.split("?")[0]))
    if (fs.existsSync(file) && fs.statSync(file).isDirectory())
      file = path.join(file, "index.html")
    let status = 200
    if (!fs.existsSync(file)) {
      file = path.join(root, "404.html")
      status = 404
    }
    res.writeHead(status, {
      "content-type": TYPES[path.extname(file).toLowerCase()] || "text/plain",
    })
    fs.createReadStream(file).pipe(res)
  })
  return new Promise(resolve => server.listen(port, () => resolve(server)))
}
