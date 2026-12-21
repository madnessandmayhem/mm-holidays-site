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
  })

  describe("when a required field is missing", () => {
    it("shows an error and does not contact the server", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      await form.clearChildField("Child's first name")
      await form.submit()

      await form.seesErrorOn("This cannot be empty")
      expect(fakeBookingServer.requests).toHaveLength(0)
    })
  })
})
