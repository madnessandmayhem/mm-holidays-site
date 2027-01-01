/**
 * @jest-environment node
 */
import { anApplication } from "../support/applications"
import { theBookingFunction } from "../support/bookingFunction"
import {
  outages,
  resetFakeBackend,
  sentry,
  theEmailsSent,
  theSpreadsheet,
} from "../support/fakeBackend"
import { everythingIn, theLogs } from "../support/theLogs"

beforeEach(() => {
  resetFakeBackend()
  theBookingFunction.isConfigured()
  theLogs.areRecorded()
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe("the booking function: a valid application", () => {
  it("responds 200", async () => {
    const response = await theBookingFunction.receives(anApplication())

    expect(response.statusCode).toBe(200)
  })

  it("adds one row to the Raw Bookings tab, starting at row 2", async () => {
    await theBookingFunction.receives(anApplication())

    expect(theSpreadsheet.writesTo("Raw Bookings")).toHaveLength(1)
    expect(theSpreadsheet.writesTo("Raw Bookings")[0].range).toBe(
      "Raw Bookings!A2:BF2",
    )
  })

  it("adds the same row to the Bookings tab, starting at column B", async () => {
    await theBookingFunction.receives(anApplication())

    expect(theSpreadsheet.writesTo("Bookings")).toHaveLength(1)
    expect(theSpreadsheet.writesTo("Bookings")[0].range).toBe("Bookings!B2:BG2")
    expect(theSpreadsheet.writesTo("Bookings")[0].values).toEqual(
      theSpreadsheet.writesTo("Raw Bookings")[0].values,
    )
  })

  it("writes to the spreadsheet named in GOOGLE_SPREADSHEET_ID", async () => {
    await theBookingFunction.receives(anApplication())

    const spreadsheets = theSpreadsheet.allWrites.map(w => w.spreadsheetId)
    expect(spreadsheets).toEqual(["spreadsheet-123", "spreadsheet-123"])
  })

  it("lets Google Sheets interpret the values as if typed in", async () => {
    await theBookingFunction.receives(anApplication())

    expect(theSpreadsheet.allWrites[0].valueInputOption).toBe("USER_ENTERED")
  })

  it.each(["=1+1", "+1+1", "-1+1", "@SUM(1)", "  =1+1"])(
    "stores the answer %j as text, not a formula",
    async answer => {
      await theBookingFunction.receives(anApplication({ anythingElse: answer }))

      const row = theSpreadsheet.row("Raw Bookings", 2)
      expect(row).toContain(`'${answer}`)
      expect(row).not.toContain(answer)
    },
  )

  it("shows the answer as it was typed in the camp leader email", async () => {
    await theBookingFunction.receives(anApplication({ anythingElse: "=1+1" }))

    const [email] = theEmailsSent.to("bookings@madnessandmayhem.org.uk")
    expect(email.html).toContain("<br/>=1+1</p>")
  })

  it("puts the applicant's details in the row", async () => {
    await theBookingFunction.receives(
      anApplication({ campChoice: "2", childFirstName: "Joe" }),
    )

    const row = theSpreadsheet.row("Raw Bookings", 2)
    expect(row).toEqual(
      expect.arrayContaining(["2", "Joe", "Webster", "Male", "10/3/2013"]),
    )
  })

  it("puts the form submission date (today) at the end of the row", async () => {
    await theBookingFunction.receives(anApplication())

    const row = theSpreadsheet.row("Raw Bookings", 2) as Array<string>
    expect(row[row.length - 1]).toMatch(/^\d{2}\/\d{2}\/\d{4}$/)
  })

  it("prefixes phone numbers with an apostrophe so Sheets keeps them as text", async () => {
    await theBookingFunction.receives(
      anApplication({
        childPhone: "07700 900111",
        parentPhone: "07700 900222",
      }),
    )

    const row = theSpreadsheet.row("Raw Bookings", 2)
    expect(row).toContain("'07700 900111")
    expect(row).toContain("'07700 900222")
  })

  it("adds each new application below the previous one", async () => {
    await theBookingFunction.receives(anApplication({ childFirstName: "Joe" }))
    await theBookingFunction.receives(anApplication({ childFirstName: "Ann" }))
    await theBookingFunction.receives(anApplication({ childFirstName: "Bob" }))

    expect(theSpreadsheet.writesTo("Raw Bookings").map(w => w.range)).toEqual([
      "Raw Bookings!A2:BF2",
      "Raw Bookings!A3:BF3",
      "Raw Bookings!A4:BF4",
    ])
    expect(theSpreadsheet.row("Raw Bookings", 3)).toContain("Ann")
    expect(theSpreadsheet.row("Bookings", 4)).toContain("Bob")
  })
})

describe("the booking function: emails", () => {
  it("sends a confirmation to the parent", async () => {
    await theBookingFunction.receives(anApplication())

    const [email] = theEmailsSent.to("sue@example.com")
    expect(email.subject).toBe(
      "Your application for M+M Holidays has been received.",
    )
    expect(email.from).toBe("M+M Bookings <bookings@madnessandmayhem.org.uk>")
  })

  it("makes it clear in the confirmation that a place is not confirmed yet", async () => {
    await theBookingFunction.receives(anApplication())

    const [email] = theEmailsSent.to("sue@example.com")
    expect(email.html).toContain(
      "Please note this email is not confirmation of a place. We aim to confirm availability of a place within 10 days.",
    )
  })

  it("names the camper and the week in the confirmation", async () => {
    await theBookingFunction.receives(
      anApplication({ campChoice: "3", childFirstName: "Joe" }),
    )

    const [email] = theEmailsSent.to("sue@example.com")
    expect(email.html).toContain("Joe Webster")
    expect(email.html).toContain("Week 3")
  })

  // the birthdays either side of 1 September decide which camp someone is in
  it.each([
    ["a Max boy", "Male", "31/8/2018", 320],
    ["a Max girl", "Female", "31/8/2018", 320],
    ["a Madness boy", "Male", "10/3/2013", 320],
    ["a Madness girl", "Female", "10/3/2013", 320],
    ["the youngest Madness boy", "Male", "31/8/2015", 320],
    ["the oldest Madness boy", "Male", "1/9/2012", 320],
    ["the youngest Mayhem boy", "Male", "31/8/2012", 255],
    ["the oldest Mayhem boy", "Male", "1/9/2008", 255],
    ["the youngest Mayhem girl", "Female", "31/8/2012", 320],
    ["the oldest Mayhem girl", "Female", "1/9/2008", 320],
  ] as const)(
    "tells %s (%s, born %s) the full price is £%s",
    async (_who, gender, dateOfBirth, price) => {
      const [childDobDay, childDobMonth, childDobYear] = dateOfBirth.split("/")

      await theBookingFunction.receives(
        anApplication({ gender, childDobDay, childDobMonth, childDobYear }),
      )

      const [email] = theEmailsSent.to("sue@example.com")
      expect(email.html).toContain(`<li>Full price: £${price}</li>`)
    },
  )

  it.each(["1", "2", "3"] as const)(
    "tells a Mayhem boy the full price is £255 on Week %s",
    async campChoice => {
      await theBookingFunction.receives(
        anApplication({ campChoice, gender: "Male", childDobYear: "2011" }),
      )

      const [email] = theEmailsSent.to("sue@example.com")
      expect(email.html).toContain("<li>Full price: £255</li>")
    },
  )

  it("sends the confirmation to the young person when there is no parent email", async () => {
    await theBookingFunction.receives(
      anApplication({ parentEmail: "", childEmail: "joe@example.com" }),
    )

    expect(theEmailsSent.to("joe@example.com")).toHaveLength(1)
    expect(theEmailsSent.to("sue@example.com")).toHaveLength(0)
  })

  it("notifies bookings@ and the leaders of the chosen week", async () => {
    await theBookingFunction.receives(anApplication({ campChoice: "2" }))

    const email = theEmailsSent.all.find(e =>
      e.to.includes("bookings@madnessandmayhem.org.uk"),
    )
    expect(email?.to).toEqual([
      "bookings@madnessandmayhem.org.uk",
      "week2@madnessandmayhem.org.uk",
    ])
    expect(email?.subject).toBe(
      "(Joe Webster) New submission from booking form",
    )
  })

  it("sends exactly two emails per application", async () => {
    await theBookingFunction.receives(anApplication())

    expect(theEmailsSent.all).toHaveLength(2)
  })
})

describe("the booking function: applications it refuses", () => {
  it.each([
    [
      "record keeping not accepted",
      { acceptRecordKeeping: false },
      "You must accept record keeping",
    ],
    [
      "child confirmation not ticked",
      { childConfirmation: false },
      "The child confirmation box must be ticked",
    ],
    [
      "mobile declaration not ticked",
      { mobileConfirmation: false },
      "The mobile phone declaration box must be ticked",
    ],
    [
      "parent confirmation not ticked",
      { parentConfirmation: false },
      "The parent confirmation box must be ticked",
    ],
    [
      "no email address at all",
      { parentEmail: "", childEmail: "" },
      "Please provide an email",
    ],
  ])("%s: responds 400 and stores nothing", async (_why, changes, message) => {
    const response = await theBookingFunction.receives(anApplication(changes))

    expect(response).toEqual({ statusCode: 400, body: message })
    expect(theSpreadsheet.allWrites).toHaveLength(0)
    expect(theEmailsSent.all).toHaveLength(0)
  })
})

describe("the booking function: when something goes wrong", () => {
  it("tells the parent to contact us, and sends no emails, if the sheet cannot be written", async () => {
    outages.googleSheetsIsDown()

    const response = await theBookingFunction.receives(anApplication())

    expect(response.statusCode).toBe(500)
    expect(response.body).toBe(
      "Could not store booking. Please contact bookings@madnessandmayhem.org.uk",
    )
    expect(theEmailsSent.all).toHaveLength(0)
    expect(sentry.errorsReported).toHaveLength(1)
  })

  it("does not store the booking if Google refuses the service account", async () => {
    outages.googleRefusesTheServiceAccount()

    const response = await theBookingFunction.receives(anApplication())

    expect(response.statusCode).toBe(500)
    expect(theSpreadsheet.allWrites).toHaveLength(0)
    expect(sentry.errorsReported).toHaveLength(1)
  })

  it("still succeeds, having stored the booking, if the parent's confirmation email fails", async () => {
    outages.emailsToAddressFail("sue@example.com")

    const response = await theBookingFunction.receives(anApplication())

    expect(response.statusCode).toBe(200)
    expect(theSpreadsheet.writesTo("Raw Bookings")).toHaveLength(1)
    expect(sentry.errorsReported).toHaveLength(1)
  })

  it("still tells the leaders if the parent's confirmation email fails", async () => {
    outages.emailsToAddressFail("sue@example.com")

    await theBookingFunction.receives(anApplication())

    expect(theEmailsSent.to("bookings@madnessandmayhem.org.uk")).toHaveLength(1)
  })

  it("still sends the parent's confirmation if the leaders' email fails", async () => {
    outages.emailsToAddressFail("bookings@madnessandmayhem.org.uk")

    const response = await theBookingFunction.receives(anApplication())

    expect(response.statusCode).toBe(200)
    expect(theEmailsSent.to("sue@example.com")).toHaveLength(1)
    expect(sentry.errorsReported).toHaveLength(1)
  })

  it("responds 500 and reports to Sentry if the request has no body", async () => {
    const response = await theBookingFunction.receivesBody(null)

    expect(response).toEqual({
      statusCode: 500,
      body: "Error submitting. Please try again.",
    })
    expect(sentry.errorsReported).toHaveLength(1)
  })

  it("responds 500 if the body is not JSON", async () => {
    const response = await theBookingFunction.receivesBody("not json")

    expect(response.statusCode).toBe(500)
    expect(theSpreadsheet.allWrites).toHaveLength(0)
  })

  it("responds 500 if a required environment variable is missing", async () => {
    theBookingFunction.missingEnvironmentVariable("GOOGLE_SPREADSHEET_ID")

    const response = await theBookingFunction.receives(anApplication())

    expect(response.statusCode).toBe(500)
    expect(theSpreadsheet.allWrites).toHaveLength(0)
  })
})

describe("the booking function: monitoring", () => {
  it("sets up Sentry with the backend DSN", async () => {
    await theBookingFunction.receives(anApplication())

    expect(sentry.initialisedWith).toEqual([
      { dsn: "https://sentry.example/1" },
    ])
  })
})

describe("the booking function: keeping personal details private", () => {
  const PERSONAL_DETAILS = {
    childFirstName: "Josephine",
    childLastName: "Privately",
    childAddressLine1: "99 Secret Street",
    childPhone: "07700 900999",
    childEmail: "josephine@example.com",
    parentFirstName: "Susannah",
    parentEmail: "susannah@example.com",
    medicalIssues: "Carries an epipen",
    behaviouralNeeds: "Anxious in crowds",
  }

  const expectNothingPersonalWasRecorded = () => {
    const recorded = theLogs.text + everythingIn(sentry.errorsReported)
    Object.values(PERSONAL_DETAILS).forEach(detail =>
      expect(recorded).not.toContain(detail),
    )
  }

  it("logs nothing personal when a booking succeeds", async () => {
    await theBookingFunction.receives(anApplication(PERSONAL_DETAILS))

    expect(theLogs.text).toContain("handling booking")
    expectNothingPersonalWasRecorded()
  })

  it("reports only the kind of error when the sheet refuses the row", async () => {
    outages.googleSheetsRefusesNewRows()

    await theBookingFunction.receives(anApplication(PERSONAL_DETAILS))

    const summary = "Failed to append row to google sheet: GaxiosError 503"
    expect(theLogs.text).toContain(summary)
    expect(sentry.errorsReported).toEqual([
      expect.objectContaining({ message: summary }),
    ])
    expectNothingPersonalWasRecorded()
  })

  it.each([
    ["the family's", PERSONAL_DETAILS.parentEmail],
    ["the leaders'", "bookings@madnessandmayhem.org.uk"],
  ])("reports nothing personal when %s email fails", async (_who, address) => {
    outages.emailsToAddressFail(address)

    await theBookingFunction.receives(anApplication(PERSONAL_DETAILS))

    expect(sentry.errorsReported).toHaveLength(1)
    expectNothingPersonalWasRecorded()
  })

  it("reports nothing personal when the request is garbled", async () => {
    await theBookingFunction.receivesBody(PERSONAL_DETAILS.medicalIssues)

    expect(theLogs.text).toContain("Could not handle booking: SyntaxError")
    expect(sentry.errorsReported).toHaveLength(1)
    expectNothingPersonalWasRecorded()
  })

  it("still says which environment variable is missing", async () => {
    theBookingFunction.missingEnvironmentVariable("GOOGLE_SPREADSHEET_ID")

    await theBookingFunction.receives(anApplication(PERSONAL_DETAILS))

    expect(theLogs.text).toContain("Could not get envvar GOOGLE_SPREADSHEET_ID")
  })
})
