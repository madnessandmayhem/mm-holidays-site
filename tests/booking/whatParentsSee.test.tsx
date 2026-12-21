import { BookingFormPage } from "../support/bookingFormPage"

describe("What parents are told on the form", () => {
  it("makes clear, just before Submit, that this is an application and not a confirmed place", () => {
    const form = BookingFormPage.open()

    form.seesTheApplicationNotice()
  })

  it("explains the mobile phone policy for each age group", () => {
    const form = BookingFormPage.open()

    form.seesTheMobilePhonePolicy()
  })
})
