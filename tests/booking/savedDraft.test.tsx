import { BookingFormPage } from "../support/bookingFormPage"
import { fakeBookingServer } from "../support/fakeBookingServer"
import { aMadnessBoy } from "../support/applicants"

beforeEach(() => fakeBookingServer.reset())

describe("Saved draft", () => {
  it("is saved in the browser as the family type", async () => {
    const form = BookingFormPage.open()

    await form.typeIntoChildField("Child's first name", "Joe")

    expect(form.draftSavedInTheBrowser()).toMatchObject({
      childFirstName: "Joe",
    })
  })

  it("is restored if the family close the page and come back", async () => {
    const firstVisit = BookingFormPage.open()
    await firstVisit.fillInEverythingFor(aMadnessBoy({ week: 2 }))
    firstVisit.leaveThePage()

    const secondVisit = BookingFormPage.open()

    expect(secondVisit.childField("Child's first name")).toBe("Joe")
    expect(secondVisit.childField("Postcode")).toBe("NN1 1AA")
    expect(secondVisit.selectedWeek()).toBe("2")
  })

  it("lets them carry on and send the restored application", async () => {
    const firstVisit = BookingFormPage.open()
    await firstVisit.fillInEverythingFor(aMadnessBoy())
    firstVisit.leaveThePage()

    const secondVisit = BookingFormPage.open()
    await secondVisit.submit()
    await secondVisit.seesTheApplicationAccepted()

    expect(fakeBookingServer.lastApplication).toMatchObject({
      childFirstName: "Joe",
      parentEmail: "sue@example.com",
    })
  })

  describe("when the booking page pre-fills the form (Book another child)", () => {
    const sue = {
      parentFirstName: "Sue",
      parentLastName: "Webster",
      parentEmail: "sue@example.com",
    }

    it("uses the details the page supplies", () => {
      const form = BookingFormPage.open({ prefilledByThePage: sue })

      expect(form.parentField("First name")).toBe("Sue")
      expect(form.parentField("Email")).toBe("sue@example.com")
    })

    it("prefers a saved draft over what the page supplies", async () => {
      const firstVisit = BookingFormPage.open()
      await firstVisit.fillInParentDetails({
        title: "Mr",
        firstName: "Tom",
        lastName: "Webster",
        phone: "07700 900333",
        email: "tom@example.com",
      })
      firstVisit.leaveThePage()

      const secondVisit = BookingFormPage.open({ prefilledByThePage: sue })

      expect(secondVisit.parentField("First name")).toBe("Tom")
    })
  })
})
