import { waitFor } from "@testing-library/react"
import fetch from "unfetch"
import type { Params } from "../../functions/book"

// (unfetch and Sentry are mocked in tests/setup.ts so that the mocks exist
// before the form is imported.)

const mockedFetch = fetch as unknown as jest.Mock

type Response = { status: number; body: string }

/**
 * Stands in for the Netlify booking function that the form POSTs to.
 */
export const fakeBookingServer = {
  reset() {
    mockedFetch.mockReset()
    this.respondsWith({ status: 200, body: "OK" })
  },

  respondsWith(response: Response) {
    mockedFetch.mockResolvedValue({
      status: response.status,
      text: async () => response.body,
    })
  },

  neverResponds() {
    mockedFetch.mockReturnValue(new Promise(() => undefined))
  },

  failsToConnect() {
    mockedFetch.mockRejectedValue(new Error("Network request failed"))
  },

  get requests(): Array<{ url: string; method: string; body: Params }> {
    return mockedFetch.mock.calls.map(([url, options]) => ({
      url,
      method: options.method,
      body: JSON.parse(options.body),
    }))
  },

  async waitForAnApplication() {
    await waitFor(() => expect(mockedFetch).toHaveBeenCalled())
  },

  get lastApplication(): Params {
    const requests = this.requests
    return requests[requests.length - 1].body
  },
}
