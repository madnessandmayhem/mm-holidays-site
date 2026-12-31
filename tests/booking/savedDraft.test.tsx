import { BookingFormPage } from "../support/bookingFormPage"
import { fakeBookingServer } from "../support/fakeBookingServer"
import { aMadnessBoy } from "../support/applicants"
import { theBrowser } from "../support/theBrowser"

beforeEach(() => fakeBookingServer.reset())
afterEach(() => theBrowser.behavesNormallyAgain())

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

  describe("when the browser will not save a draft", () => {
    it.each([
      ["blocks storage", () => theBrowser.blocksStorage()],
      ["has no space left", () => theBrowser.hasNoStorageSpaceLeft()],
    ])("still takes an application if it %s", async (_why, misbehave) => {
      misbehave()
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.requests).toHaveLength(1)
      expect(fakeBookingServer.lastApplication).toMatchObject({
        childFirstName: "Joe",
      })
    })

    it("still checks the answers before sending them", async () => {
      theBrowser.hasNoStorageSpaceLeft()
      const form = BookingFormPage.open()

      await form.submit()
      await form.seesMessage(/Some fields are invalid/)

      expect(fakeBookingServer.requests).toHaveLength(0)
    })
  })

  describe("when the saved draft is corrupt", () => {
    it.each([
      '{"childFirstName":"Jo',
      "",
      "null",
      "42",
      '"Joe"',
      "[1,2]",
      '{"childFirstName":null,"childPostcode":7,"campChoice":"9"}',
    ])("starts from a blank form that works: %s", async draft => {
      theBrowser.hasASavedDraft(draft)
      const form = BookingFormPage.open()

      expect(form.childField("Child's first name")).toBe("")
      expect(form.selectedWeek()).toBe("1")
      await form.fillInEverythingFor(aMadnessBoy())
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.requests).toHaveLength(1)
    })

    it("keeps the answers that are still usable", () => {
      theBrowser.hasASavedDraft(
        '{"childFirstName":"Joe","childLastName":null,"campChoice":"2"}',
      )
      const form = BookingFormPage.open()

      expect(form.childField("Child's first name")).toBe("Joe")
      expect(form.childField("Child's surname")).toBe("")
      expect(form.selectedWeek()).toBe("2")
    })
  })
})
