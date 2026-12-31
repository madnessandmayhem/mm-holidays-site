import { inspect } from "util"

const METHODS = ["log", "info", "warn", "error", "debug"] as const

let logged: Array<unknown> = []

/** Everything the booking function writes to Netlify's function log. */
export const theLogs = {
  /** Start recording (and keep the test output quiet). */
  areRecorded() {
    logged = []
    METHODS.forEach(method =>
      jest.spyOn(console, method).mockImplementation((...args) => {
        logged.push(...args)
      }),
    )
  },

  get text() {
    return everythingIn(logged)
  },
}

/** All the text in a value, however deeply it is nested. */
export const everythingIn = (value: unknown): string =>
  inspect(value, { depth: Infinity, maxArrayLength: null, showHidden: true })
