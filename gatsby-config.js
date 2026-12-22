const { createProxyMiddleware } = require("http-proxy-middleware")
const dotenv = require("dotenv")
dotenv.config()
const site = require("./src/constants/site.json")

const getEnv = name => {
  const value = process.env[name]
  if (value == null) {
    throw new Error(`Could not find envvar with name '${name}'`)
  }
  return value
}

// undefined | string
const GA_ID = process.env["GOOGLE_ANALYTICS_ID"]

module.exports = {
  siteMetadata: {
    ...site,
    baseUrl: getEnv("DEPLOY_URL"),
  },
  developMiddleware: app => {
    app.use(
      "/.netlify/functions/",
      createProxyMiddleware({
        target: "http://localhost:9999",
        pathRewrite: {
          "/.netlify/functions/": "/.netlify/functions/",
        },
      }),
    )
  },
  plugins: [
    "gatsby-plugin-typescript",
    "gatsby-transformer-sharp",
    "gatsby-plugin-sharp",
    "gatsby-plugin-image",
    "gatsby-plugin-netlify",
    {
      resolve: `gatsby-source-filesystem`,
      options: {
        name: `images`,
        path: `${__dirname}/src/images`,
      },
    },
    {
      resolve: `gatsby-plugin-manifest`,
      options: {
        name: "M+M Holidays",
        start_url: "/",
        background_color: "#fff",
        theme_color: "#fff",
        display: "browser",
        icon: "src/images/logo_black_square.png",
      },
    },
    ...(GA_ID != null
      ? [
          {
            resolve: `gatsby-plugin-google-analytics`,
            options: {
              trackingId: GA_ID,
              anonymize: true,
              respectDNT: true,
            },
          },
        ]
      : []),
    "gatsby-plugin-styled-components",
    {
      resolve: `gatsby-source-filesystem`,
      options: {
        name: `markdown-pages`,
        path: `${__dirname}/src/content`,
      },
    },
    {
      resolve: `gatsby-transformer-remark`,
      options: {
        plugins: [
          "gatsby-remark-external-links",
          "gatsby-remark-copy-linked-files",
        ],
      },
    },
    "gatsby-plugin-catch-links",
  ],
}
