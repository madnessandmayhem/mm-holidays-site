import "@testing-library/jest-dom"

// The form decides "is the applicant 18+" and similar from the current date,
// so pin it to the day bookings open for 2027.
jest.mock("unfetch", () => ({ __esModule: true, default: jest.fn() }))
jest.mock("@sentry/browser", () => ({
  addBreadcrumb: jest.fn(),
  captureException: jest.fn(),
}))

export const TODAY = new Date("2027-01-04T10:00:00Z")

beforeEach(() => {
  jest.useFakeTimers({ now: TODAY, advanceTimers: true })
  window.localStorage.clear()
})

afterEach(() => {
  jest.useRealTimers()
})
