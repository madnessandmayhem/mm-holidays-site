import type { HandlerContext, HandlerEvent } from "@netlify/functions"
import { handler } from "../../functions/book"
import type { Params } from "../../functions/book"

const ENVIRONMENT = {
  MM_AWS_ACCESS_KEY: "aws-key",
  MM_AWS_SECRET_ACCESS_KEY: "aws-secret",
  GOOGLE_SPREADSHEET_ID: "spreadsheet-123",
  GOOGLE_CLIENT_EMAIL: "bookings@project.iam.example",
  GOOGLE_PRIVATE_KEY: JSON.stringify("-----PRIVATE KEY-----"),
  SENTRY_DSN_BACKEND: "https://sentry.example/1",
}

/** The Netlify function the booking form POSTs to. */
export const theBookingFunction = {
  /** Set the environment variables Netlify provides in production. */
  isConfigured() {
    Object.assign(process.env, ENVIRONMENT)
  },

  missingEnvironmentVariable(name: keyof typeof ENVIRONMENT) {
    delete process.env[name]
  },

  async receives(application: Params) {
    return await this.receivesBody(JSON.stringify(application))
  },

  async receivesBody(body: string | null) {
    const event = { body } as HandlerEvent
    const response = await handler(event, {} as HandlerContext, () => undefined)
    return response as { statusCode: number; body: string }
  },
}
