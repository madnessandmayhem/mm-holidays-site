import { BookingFormPage } from "../support/bookingFormPage"
import { fakeBookingServer } from "../support/fakeBookingServer"
import { aMadnessBoy } from "../support/applicants"

beforeEach(() => fakeBookingServer.reset())

describe("Choosing dates", () => {
  it("offers the three weeks of 2027", () => {
    const form = BookingFormPage.open()

    expect(form.datesOfferedFor(1)).toContain("Sat 24th – Sat 31st July 2027")
    expect(form.datesOfferedFor(2)).toContain(
      "Sat 31st July – Sat 7th August 2027",
    )
    expect(form.datesOfferedFor(3)).toContain("Sat 7th – Sat 14th August 2027")
  })

  it("starts on Week 1", () => {
    const form = BookingFormPage.open()

    expect(form.selectedWeek()).toBe("1")
  })

  describe("alternative weeks", () => {
    it("doesn't offer the chosen week as an alternative to itself", async () => {
      const form = BookingFormPage.open()

      await form.chooseWeek(2)

      expect(form.offersAlternativeWeek(1)).toBe(true)
      expect(form.offersAlternativeWeek(2)).toBe(false)
      expect(form.offersAlternativeWeek(3)).toBe(true)
    })

    it("sends the ticked alternatives with the application", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy({ week: 1 }))
      await form.tickAlternativeWeek(2)
      await form.tickAlternativeWeek(3)
      await form.submit()
      await fakeBookingServer.waitForAnApplication()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.lastApplication).toMatchObject({
        campChoice: "1",
        alternativeWeeks: "2,3",
      })
    })

    it("sends no alternatives when none are ticked", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy({ week: 3 }))
      await form.submit()
      await fakeBookingServer.waitForAnApplication()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.lastApplication).toMatchObject({
        campChoice: "3",
        alternativeWeeks: "",
      })
    })

    it("drops an alternative if it is then chosen as the main week", async () => {
      const form = BookingFormPage.open()

      await form.fillInEverythingFor(aMadnessBoy({ week: 1 }))
      await form.tickAlternativeWeek(2)
      await form.chooseWeek(2)
      await form.submit()
      await fakeBookingServer.waitForAnApplication()
      await form.seesTheApplicationAccepted()

      expect(fakeBookingServer.lastApplication).toMatchObject({
        campChoice: "2",
        alternativeWeeks: "",
      })
    })
  })
})
