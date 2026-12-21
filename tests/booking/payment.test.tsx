import { BookingFormPage } from "../support/bookingFormPage"
import { fakeBookingServer } from "../support/fakeBookingServer"
import { aMadnessBoy, withDateOfBirth, withSex } from "../support/applicants"

beforeEach(() => fakeBookingServer.reset())

const bornInSchoolYear = (year: 5 | 9 | 11) =>
  ({ 5: ["10", "3", "2016"], 9: ["10", "3", "2013"], 11: ["10", "3", "2011"] }[
    year
  ])

describe("Payment", () => {
  describe("the price of the full payment option", () => {
    it("is £320 until a date of birth is entered", () => {
      const form = BookingFormPage.open()

      expect(form.paymentOption("Full")).toBe("Full (£320)")
    })

    it.each([
      ["a Max boy", 5, "Male", "£320"],
      ["a Max girl", 5, "Female", "£320"],
      ["a Madness boy", 9, "Male", "£320"],
      ["a Madness girl", 9, "Female", "£320"],
      ["a Mayhem girl", 11, "Female", "£320"],
      ["a Mayhem boy (camping, so cheaper)", 11, "Male", "£255"],
    ] as const)("for %s is %s", async (_who, schoolYear, sex, price) => {
      const form = BookingFormPage.open()
      const [day, month, year] = bornInSchoolYear(schoolYear)

      await form.enterDateOfBirth({ day, month, year })
      await form.chooseSex(sex)

      expect(form.paymentOption("Full")).toBe(`Full (${price})`)
    })

    it.each([1, 2, 3] as const)("is the same on Week %s", async week => {
      const form = BookingFormPage.open()
      await form.chooseWeek(week)
      await form.enterDateOfBirth({ day: "10", month: "3", year: "2011" })
      await form.chooseSex("Male")

      expect(form.paymentOption("Full")).toBe("Full (£255)")
    })
  })

  describe("the deposit", () => {
    it("is £40", () => {
      const form = BookingFormPage.open()

      expect(form.paymentOption("Deposit")).toBe("Deposit (£40)")
    })
  })

  describe("the choice sent with the application", () => {
    it.each(["Full", "Deposit"] as const)("sends %s", async amount => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      await form.choosesToPay(amount)
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.lastApplication.paymentAmount).toBe(amount)
    })

    it("is optional, and sent as null when not chosen", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy())
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.lastApplication.paymentAmount).toBeNull()
    })
  })

  it("sends a Mayhem girl's sex as Female", async () => {
    const form = BookingFormPage.open()
    const girl = withSex(
      withDateOfBirth(aMadnessBoy(), "10", "3", "2011"),
      "Female",
    )

    await form.fillInEverythingFor(girl)
    await form.submit()
    await form.seesTheApplicationAccepted()

    expect(fakeBookingServer.lastApplication.gender).toBe("Female")
  })
})
