import { theErrorReporter } from "../support/theErrorReporter"
import { BookingFormPage } from "../support/bookingFormPage"
import { fakeBookingServer } from "../support/fakeBookingServer"
import { aMadnessBoy } from "../support/applicants"

beforeEach(() => fakeBookingServer.reset())

describe("Submitting an application", () => {
  describe("when everything is filled in correctly", () => {
    it("sends the application to the booking function", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy({ week: 2 }))
      await form.choosesToPay("Deposit")
      await form.submit()
      await fakeBookingServer.waitForAnApplication()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.requests).toHaveLength(1)
      expect(fakeBookingServer.requests[0]).toMatchObject({
        url: "/.netlify/functions/book",
        method: "POST",
        body: {
          campChoice: "2",
          childFirstName: "Joe",
          childLastName: "Webster",
          paymentAmount: "Deposit",
          parentEmail: "sue@example.com",
        },
      })
    })

    it("tells the page the application is complete", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(form.completedWith).toMatchObject({
        childFirstName: "Joe",
        parentEmail: "sue@example.com",
      })
    })

    it("forgets the saved draft, so the next application starts blank", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      expect(form.draftSavedInTheBrowser()).not.toBeNull()
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(form.draftSavedInTheBrowser()).toBeNull()
    })
  })

  it("leaves the family's answers out of error reports", async () => {
    fakeBookingServer.respondsWith({ status: 500, body: "Boom" })
    const form = BookingFormPage.open()

    await form.fillInEverythingFor(aMadnessBoy())
    await form.submit()
    await form.seesMessage(/Boom/)

    expect(theErrorReporter.everythingSent).toContain("Submitted form")
    expect(theErrorReporter.everythingSent).toContain("Boom")
    expect(theErrorReporter.everythingSent).not.toMatch(
      /Joe|Webster|High Street|example\.com|07700/,
    )
  })

  describe("while waiting for the server", () => {
    it("shows the submit button as busy and ignores further clicks", async () => {
      fakeBookingServer.neverResponds()
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      await form.submit()
      await form.submit()

      await form.seesTheSubmitButtonBusy()
      expect(fakeBookingServer.requests).toHaveLength(1)
    })
  })

  describe("when the server rejects the application", () => {
    it("shows the server's message and keeps what was typed", async () => {
      fakeBookingServer.respondsWith({
        status: 400,
        body: "Please provide an email",
      })
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      await form.submit()

      await form.seesMessage(/Please provide an email/)
      await form.seesMessage(/Could not submit form/)
      await form.waitUntilSubmissionIsFinished()
      form.seesTheApplicationNotAccepted()
      expect(form.childField("Child's first name")).toBe("Joe")
    })

    it("keeps the saved draft so nothing is lost", async () => {
      fakeBookingServer.respondsWith({ status: 500, body: "Boom" })
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      await form.submit()
      await form.seesMessage(/Boom/)

      expect(form.draftSavedInTheBrowser()).toMatchObject({
        childFirstName: "Joe",
      })
    })
  })

  describe("when the connection fails", () => {
    it("shows an error, and the application can be sent again", async () => {
      fakeBookingServer.failsToConnect()
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      await form.submit()
      await form.seesMessage(/Network request failed/)
      await form.waitUntilSubmissionIsFinished()
      form.seesTheApplicationNotAccepted()

      fakeBookingServer.respondsWith({ status: 200, body: "OK" })
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.requests).toHaveLength(2)
    })
  })
})
