import { BookingFormPage } from "../support/bookingFormPage"
import { fakeBookingServer } from "../support/fakeBookingServer"
import { aMadnessBoy, withDateOfBirth } from "../support/applicants"

beforeEach(() => fakeBookingServer.reset())

const TOO_OLD_OR_YOUNG =
  "Unfortunately, M+M cannot accommodate young people of this age. Please contact us if you think this is a mistake."

describe("Date of birth", () => {
  describe("the age group is worked out from the school year in 2027", () => {
    // School years run 1 September to 31 August.
    describe.each([
      ["31 Aug 2018", "31", "8", "2018", 4, "Max"],
      ["1 Sep 2015", "1", "9", "2015", 6, "Max"],
      ["31 Aug 2015", "31", "8", "2015", 7, "Madness"],
      ["10 Mar 2013", "10", "3", "2013", 9, "Madness"],
      ["1 Sep 2012", "1", "9", "2012", 9, "Madness"],
      ["31 Aug 2012", "31", "8", "2012", 10, "Mayhem"],
      ["1 Sep 2008", "1", "9", "2008", 13, "Mayhem"],
    ])("born %s", (_description, day, month, year, schoolYear, ageGroup) => {
      it(`is in year ${schoolYear}, so ${ageGroup}`, async () => {
        const form = BookingFormPage.open()

        await form.enterDateOfBirth({ day, month, year })

        await form.seesTheAgeGroupExplained(schoolYear, ageGroup)
      })
    })

    it("doesn't guess an age group before a date of birth is entered", () => {
      const form = BookingFormPage.open()

      form.doesNotSeeAnAgeGroupExplained()
    })
  })

  describe("when the child is too young or too old for M+M", () => {
    describe.each([
      ["a day too young (1 Sep 2018, year 3)", "1", "9", "2018"],
      ["a year too old (31 Aug 2008, year 14)", "31", "8", "2008"],
      ["far too old", "1", "1", "1980"],
    ])("born %s", (_description, day, month, year) => {
      it("explains and does not send the application", async () => {
        const form = BookingFormPage.open()

        await form.fillInEverythingFor(
          withDateOfBirth(aMadnessBoy(), day, month, year),
        )
        await form.submit()

        await form.seesDateOfBirthError(TOO_OLD_OR_YOUNG)
        form.doesNotSeeAnAgeGroupExplained()
        expect(fakeBookingServer.requests).toHaveLength(0)
      })
    })

    it("applies equally to every week", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor({
        ...withDateOfBirth(aMadnessBoy(), "1", "9", "2018"),
        week: 3,
      })
      await form.submit()

      await form.seesDateOfBirthError(TOO_OLD_OR_YOUNG)
    })
  })

  describe("when the date is not filled in properly", () => {
    it("asks for a day, month and year", async () => {
      const form = BookingFormPage.open()

      await form.submit()

      await form.seesDateOfBirthError("Invalid day")
      await form.seesDateOfBirthError("Invalid month")
      await form.seesDateOfBirthError("Invalid year")
      expect(fakeBookingServer.requests).toHaveLength(0)
    })

    it("needs the year as four digits", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(
        withDateOfBirth(aMadnessBoy(), "10", "3", "13"),
      )
      await form.submit()

      await form.seesDateOfBirthError("Invalid year")
      expect(fakeBookingServer.requests).toHaveLength(0)
    })
  })

  describe("dates that do not exist", () => {
    it.each([
      ["day 0", "0", "3", "2013"],
      ["month 0", "10", "0", "2013"],
      ["month 13", "10", "13", "2013"],
      ["31st February", "31", "2", "2013"],
      ["29th February in a non-leap year", "29", "2", "2013"],
    ])("%s is rejected", async (_description, day, month, year) => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(
        withDateOfBirth(aMadnessBoy(), day, month, year),
      )
      await form.submit()

      await form.seesDateOfBirthError("That date of birth doesn't exist")
      expect(fakeBookingServer.requests).toHaveLength(0)
    })

    it("still accepts real dates that look unusual, like 29th February in a leap year", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(
        withDateOfBirth(aMadnessBoy(), "29", "2", "2012"),
      )
      await form.submit()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.requests).toHaveLength(1)
    })
  })
})
