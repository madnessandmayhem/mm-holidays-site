import * as Sentry from "@sentry/browser"
import { everythingIn } from "./theLogs"

/** Sentry in the browser (mocked in tests/setup.ts). */
export const theErrorReporter = {
  get everythingSent() {
    return everythingIn([
      (Sentry.addBreadcrumb as jest.Mock).mock.calls,
      (Sentry.captureException as jest.Mock).mock.calls,
    ])
  },
}
