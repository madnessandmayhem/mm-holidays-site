import * as Sentry from "@sentry/serverless"

/** An error whose message we wrote ourselves, with no booking details in it. */
export class SafeError extends Error {}

/**
 * Logs an error and sends it to Sentry without any booking details.
 *
 * Never log or report a caught error directly. Errors from Google carry the
 * whole request (including the row being written), SES errors can quote email
 * addresses, and JSON.parse errors quote the text they failed on. So this only
 * passes on what kind of error it was, its status and where it happened.
 */
export const reportError = (whatFailed: string, err: unknown) => {
  const report = new Error(`${whatFailed}: ${describe(err)}`)
  report.stack = [`Error: ${report.message}`, ...stackFrames(err)].join("\n")
  console.log(report.stack)
  Sentry.captureException(report)
}

const describe = (err: unknown): string => {
  if (err instanceof SafeError) {
    return err.message
  }
  // the shapes of Google's and Amazon's errors
  const error = (err ?? {}) as {
    name?: unknown
    code?: unknown
    errors?: Array<{ reason?: unknown }>
    $metadata?: { httpStatusCode?: unknown }
  }
  const details = [
    error.name,
    error.code,
    error.errors?.[0]?.reason,
    error.$metadata?.httpStatusCode,
  ].filter(isAnIdentifier)
  return details.length > 0 ? details.join(" ") : "unknown error"
}

// e.g. "GaxiosError", 403 or "ECONNRESET", but never a sentence
const isAnIdentifier = (value: unknown): value is string | number =>
  ["string", "number"].includes(typeof value) &&
  /^\w{1,60}$/.test(String(value))

const stackFrames = (err: unknown): Array<string> => {
  if (!(err instanceof Error) || err.stack === undefined) {
    return []
  }
  // the stack starts with the message, which may contain booking details
  const messageStart = err.stack.indexOf(err.message)
  if (messageStart === -1) {
    return []
  }
  return err.stack
    .slice(messageStart + err.message.length)
    .split("\n")
    .filter(line => /^\s+at /.test(line))
}
