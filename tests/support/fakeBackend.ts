/**
 * Fakes for everything the booking function talks to: Google Sheets, Amazon
 * SES (email) and Sentry. They are wired in with jest.mock in tests/setup.ts.
 */
import type { sheets_v4 } from "googleapis"

export type SentEmail = {
  from: string
  to: Array<string>
  subject: string
  html: string
}

type Write = {
  spreadsheetId: string
  tab: string
  range: string
  values: Array<string>
  valueInputOption: string
}

const state = {
  emails: [] as Array<SentEmail>,
  writes: [] as Array<Write>,
  rows: new Map<string, Map<number, Array<string>>>(),
  sentryErrors: [] as Array<unknown>,
  sentryInitialisedWith: [] as Array<unknown>,
  addressesThatFail: new Set<string>(),
  sheetsAreDown: false,
  sheetsAreReadOnly: false,
  googleAuthorisationFails: false,
}

const parseRange = (range: string) => {
  const [tab, cells] = range.split("!")
  const [, startRow] = cells
    .split(":")[0]
    .match(/^[A-Z]+(\d+)$/) as RegExpMatchArray
  return { tab, startRow: Number(startRow) }
}

/** Google's errors carry the request that failed, including its body. */
const googleError = (message: string, request: unknown) =>
  Object.assign(new Error(`${message}: ${JSON.stringify(request)}`), {
    name: "GaxiosError",
    code: 503,
    config: { data: request },
  })

class FakeJWT {
  async authorize() {
    if (state.googleAuthorisationFails) {
      throw new Error("Google refused the service account")
    }
  }
}

const fakeSheetsClient = () => ({
  spreadsheets: {
    values: {
      async get(args: { spreadsheetId: string; range: string }) {
        if (state.sheetsAreDown) {
          throw googleError("Google Sheets is down", args)
        }
        const { tab, startRow } = parseRange(args.range)
        const rows = state.rows.get(tab) ?? new Map()
        const lastRow = Math.max(0, ...rows.keys())
        const values: Array<Array<string>> = []
        for (let row = startRow; row <= lastRow; row++) {
          values.push(rows.get(row) ?? [])
        }
        return { data: { values } }
      },
      async update(args: {
        spreadsheetId: string
        range: string
        resource: { values: Array<Array<string>> }
        valueInputOption: string
      }) {
        if (state.sheetsAreDown || state.sheetsAreReadOnly) {
          throw googleError("Google Sheets refused the row", args)
        }
        const { tab, startRow } = parseRange(args.range)
        const values = args.resource.values[0]
        if (!state.rows.has(tab)) {
          state.rows.set(tab, new Map())
        }
        state.rows.get(tab)?.set(startRow, values)
        state.writes.push({
          spreadsheetId: args.spreadsheetId,
          tab,
          range: args.range,
          values,
          valueInputOption: args.valueInputOption,
        })
      },
    },
  },
})

export const googleapisModule = {
  google: {
    auth: { JWT: FakeJWT },
    sheets: () => fakeSheetsClient() as unknown as sheets_v4.Sheets,
  },
}

export const sesModule = {
  SESClient: class {
    async send(command: { input: any }) {
      const input = command.input
      const to: Array<string> = input.Destination.ToAddresses
      if (to.some(address => state.addressesThatFail.has(address))) {
        throw new Error(`SES refused to send to ${to.join(", ")}`)
      }
      state.emails.push({
        from: input.Source,
        to,
        subject: input.Message.Subject.Data,
        html: input.Message.Body.Html.Data,
      })
    }
  },
  SendEmailCommand: class {
    constructor(public input: any) {}
  },
}

export const sentryModule = {
  AWSLambda: {
    init: (options: unknown) => {
      state.sentryInitialisedWith.push(options)
    },
  },
  captureException: (error: unknown) => {
    state.sentryErrors.push(error)
  },
}

/** The Google Sheet, as the booking function leaves it. */
export const theSpreadsheet = {
  /** Every row written to this tab, with the cell range it was written to. */
  writesTo(tab: string) {
    return state.writes.filter(write => write.tab === tab)
  },
  /** The row at this row number of this tab (1-based, like the sheet). */
  row(tab: string, rowNumber: number): Array<string> | undefined {
    return state.rows.get(tab)?.get(rowNumber)
  },
  get allWrites() {
    return state.writes
  },
}

/** Emails sent through SES. */
export const theEmailsSent = {
  get all() {
    return state.emails
  },
  to(address: string) {
    return state.emails.filter(email => email.to.includes(address))
  },
}

export const sentry = {
  get errorsReported() {
    return state.sentryErrors
  },
  get initialisedWith() {
    return state.sentryInitialisedWith
  },
}

/** Ways to make the outside world misbehave. */
export const outages = {
  googleSheetsIsDown() {
    state.sheetsAreDown = true
  },
  googleSheetsRefusesNewRows() {
    state.sheetsAreReadOnly = true
  },
  googleRefusesTheServiceAccount() {
    state.googleAuthorisationFails = true
  },
  emailsToAddressFail(address: string) {
    state.addressesThatFail.add(address)
  },
}

export const resetFakeBackend = () => {
  state.emails = []
  state.writes = []
  state.rows = new Map()
  state.sentryErrors = []
  state.sentryInitialisedWith = []
  state.addressesThatFail = new Set()
  state.sheetsAreDown = false
  state.sheetsAreReadOnly = false
  state.googleAuthorisationFails = false
}
