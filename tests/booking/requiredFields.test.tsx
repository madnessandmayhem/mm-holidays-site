import { BookingFormPage } from "../support/bookingFormPage"
import { fakeBookingServer } from "../support/fakeBookingServer"
import { aMadnessBoy } from "../support/applicants"

beforeEach(() => fakeBookingServer.reset())

describe("Required fields", () => {
  describe.each([
    "Child's first name",
    "Child's surname",
    "Line 1",
    "Town/City",
    "County",
    "Postcode",
    "Contact phone",
    "Contact email",
  ])("when the child's %s is left empty", label => {
    it("asks for it and does not send the application", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      await form.clearChildField(label)
      await form.submit()

      await form.seesThatChildField(label).showsError("This cannot be empty")
      expect(fakeBookingServer.requests).toHaveLength(0)
    })
  })

  describe("child's address line 2", () => {
    it("is optional", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      await form.clearChildField("Line 2")
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.requests).toHaveLength(1)
    })
  })

  describe.each(["First name", "Surname", "Phone", "Email"])(
    "when the parent's %s is left empty",
    label => {
      it("asks for it and does not send the application", async () => {
        const form = BookingFormPage.open()

        await form.fillInEverythingFor(aMadnessBoy())
        await form.clearParentField(label)
        await form.submit()

        await form.seesThatParentField(label).showsError("This cannot be empty")
        expect(fakeBookingServer.requests).toHaveLength(0)
      })
    },
  )

  describe("the parent's title", () => {
    it("is optional", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      await form.clearParentField("Title")
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.requests).toHaveLength(1)
    })
  })

  describe.each([
    ["recordKeeping"],
    ["youngPerson"],
    ["mobilePolicy"],
    ["parentOrCarer"],
  ] as const)("when the %s agreement is not ticked", declaration => {
    it("says it is required and does not send the application", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy(), { except: [declaration] })
      await form.submit()

      await form.seesRequiredAgreementError(declaration)
      expect(fakeBookingServer.requests).toHaveLength(0)
    })
  })

  describe.each([
    ["general", "generalPhotoPermission"],
    ["group", "groupPhotoPermission"],
    ["id", "idPhotoPermission"],
  ] as const)("when the %s photo question is unanswered", (question, field) => {
    it("says it is required and does not send the application", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy(), { except: [field] })
      await form.submit()

      await form.seesRequiredPhotoQuestionError(question)
      expect(fakeBookingServer.requests).toHaveLength(0)
    })
  })

  describe("photo permission answered 'no'", () => {
    it("is accepted, and sent as false", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy(), {
        except: ["generalPhotoPermission", "groupPhotoPermission"],
      })
      await form.answersPhotoQuestion("general", "no")
      await form.answersPhotoQuestion("group", "no")
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.lastApplication).toMatchObject({
        generalPhotoPermission: false,
        groupPhotoPermission: false,
        idPhotoPermission: true,
      })
    })
  })

  describe("when the form is submitted with problems", () => {
    it("warns that some fields are invalid", async () => {
      const form = BookingFormPage.open()

      await form.submit()

      expect(await form.seesTheInvalidFormWarning()).toBeInTheDocument()
      expect(fakeBookingServer.requests).toHaveLength(0)
    })

    it("does not warn before anything has been submitted", () => {
      const form = BookingFormPage.open()

      form.doesNotSeeTheInvalidFormWarning()
    })

    it("stops warning once everything is fixed and sent", async () => {
      const form = BookingFormPage.open()
      await form.fillInEverythingFor(aMadnessBoy())
      await form.clearChildField("Postcode")
      await form.submit()
      await form.seesTheInvalidFormWarning()

      await form.typeIntoChildField("Postcode", "NN1 1AA")
      await form.submit()
      await form.seesTheApplicationAccepted()

      form.doesNotSeeTheInvalidFormWarning()
    })
  })
})
