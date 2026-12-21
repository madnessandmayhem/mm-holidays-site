import { BookingFormPage } from "../support/bookingFormPage"
import { fakeBookingServer } from "../support/fakeBookingServer"
import {
  aMadnessBoy,
  aSeventeenYearOld,
  anEighteenYearOld,
} from "../support/applicants"

beforeEach(() => fakeBookingServer.reset())

describe("Under 18s and parent/carer details", () => {
  describe("an applicant under 18 (one day short of 18)", () => {
    it("is asked for parent/carer details", () => {
      const form = BookingFormPage.open()

      expect(form.seesParentSection()).toBe(true)
    })

    it("must fill them in before applying", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aSeventeenYearOld(), {
        except: ["parentDetails"],
      })
      await form.submit()

      await form
        .seesThatParentField("First name")
        .showsError("This cannot be empty")
      expect(fakeBookingServer.requests).toHaveLength(0)
    })

    it("sends the parent's and the child's email addresses", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aSeventeenYearOld())
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.lastApplication).toMatchObject({
        parentEmail: "sue@example.com",
        childEmail: "joe@example.com",
      })
    })
  })

  describe("an applicant who turns 18 on the day bookings open", () => {
    it("is not asked for parent/carer details", async () => {
      const form = BookingFormPage.open()

      await form.enterDateOfBirth(anEighteenYearOld().child.dob)

      expect(form.seesParentSection()).toBe(false)
    })

    it("can apply without them, with the parent fields sent empty", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(anEighteenYearOld(), {
        except: ["parentDetails"],
      })
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.lastApplication).toMatchObject({
        parentFirstName: "",
        parentLastName: "",
        parentPhone: "",
        parentEmail: "",
        childEmail: "joe@example.com",
      })
    })

    it("brings the parent section back if the date of birth is corrected", async () => {
      const form = BookingFormPage.open()
      await form.enterDateOfBirth(anEighteenYearOld().child.dob)

      await form.enterDateOfBirth(aSeventeenYearOld().child.dob)

      expect(form.seesParentSection()).toBe(true)
    })
  })

  describe("the parent's address", () => {
    it("is the child's address unless the form says otherwise", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.lastApplication).toMatchObject({
        parentAddressLine1: "1 High Street",
        parentAddressCity: "Northampton",
        parentAddressCounty: "Northamptonshire",
        parentPostcode: "NN1 1AA",
      })
    })

    it("is sent separately when the parent lives elsewhere", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      await form.saysParentLivesAtADifferentAddress({
        line1: "5 Low Road",
        line2: "Flat 2",
        city: "Leicester",
        county: "Leicestershire",
        postcode: "LE1 1AA",
      })
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.lastApplication).toMatchObject({
        childAddressLine1: "1 High Street",
        parentAddressLine1: "5 Low Road",
        parentAddressLine2: "Flat 2",
        parentAddressCity: "Leicester",
        parentAddressCounty: "Leicestershire",
        parentPostcode: "LE1 1AA",
      })
    })
  })

  describe("relationship to the child", () => {
    it("defaults to Parent", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.lastApplication.parentRelationshipToChild).toBe(
        "Parent",
      )
    })

    it("can be changed to Carer", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      await form.saysParentIs("Carer")
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.lastApplication.parentRelationshipToChild).toBe(
        "Carer",
      )
    })
  })
})
