import { BookingFormPage } from "../support/bookingFormPage"
import { fakeBookingServer } from "../support/fakeBookingServer"
import { aMadnessBoy } from "../support/applicants"

beforeEach(() => fakeBookingServer.reset())

const applyWith = async (extras: (form: BookingFormPage) => Promise<void>) => {
  const form = BookingFormPage.open()
  await form.fillInEverythingFor(aMadnessBoy())
  await extras(form)
  await form.submit()
  await form.seesTheApplicationAccepted()
  return fakeBookingServer.lastApplication
}

describe("Sibling discount", () => {
  it("is not requested by default", async () => {
    const application = await applyWith(async () => undefined)

    expect(application.siblingDiscountNames).toBe("")
  })

  it("sends the siblings' names when asked for", async () => {
    const application = await applyWith(form =>
      form.asksForSiblingDiscount("Amy Webster, Ben Webster"),
    )

    expect(application.siblingDiscountNames).toBe("Amy Webster, Ben Webster")
  })

  it("sends no names if the box is ticked and then unticked", async () => {
    const application = await applyWith(form =>
      form.typesSiblingNamesThenChangesMind("Amy Webster"),
    )

    expect(application.siblingDiscountNames).toBe("")
  })
})

describe("Bursary", () => {
  it("is not requested by default", async () => {
    const application = await applyWith(async () => undefined)

    expect(application.wantBursary).toBe(false)
  })

  it("is sent when asked for", async () => {
    const application = await applyWith(form => form.asksForABursary())

    expect(application.wantBursary).toBe(true)
  })
})

describe("Contact permission", () => {
  it("assumes no permission to contact them", async () => {
    const application = await applyWith(async () => undefined)

    expect(application).toMatchObject({
      contactByEmail: false,
      contactByPhone: false,
      contactByPost: false,
    })
  })

  it("sends the ways the family are happy to be contacted", async () => {
    const application = await applyWith(async form => {
      await form.ticksContactPermission("Email")
      await form.ticksContactPermission("Post")
    })

    expect(application).toMatchObject({
      contactByEmail: true,
      contactByPhone: false,
      contactByPost: true,
    })
  })
})

describe("How they heard about M+M", () => {
  it("sends none by default", async () => {
    const application = await applyWith(async () => undefined)

    expect(application).toMatchObject({
      heardMMWebsite: false,
      heardSocialMedia: false,
      heardBeenBefore: false,
      heardFamilyMember: false,
      heardChurch: false,
      heardFriend: false,
      heardOther: "",
    })
  })

  it("sends every source that was ticked", async () => {
    const application = await applyWith(async form => {
      await form.saysTheyHeardFrom("Friend")
      await form.saysTheyHeardFrom("Been before")
      await form.saysTheyHeardFromElsewhere("A poster")
    })

    expect(application).toMatchObject({
      heardFriend: true,
      heardBeenBefore: true,
      heardChurch: false,
      heardOther: "A poster",
    })
  })
})

describe("Other information", () => {
  it("is optional", async () => {
    const application = await applyWith(async () => undefined)

    expect(application).toMatchObject({
      dietaryNeeds: "",
      medicalIssues: "",
      behaviouralNeeds: "",
      englishNotFirstLanguage: "",
      additionalNeeds: "",
      anythingElse: "",
    })
  })

  it("sends what the family tell us", async () => {
    const application = await applyWith(async form => {
      await form.tellsUsAbout("Dietary needs", "Vegetarian")
      await form.tellsUsAbout("Medical issues or disabilities", "Asthma")
      await form.tellsUsAbout("Behavioural/social needs", "Shy at first")
      await form.tellsUsAbout(
        "If English is not your child's first language",
        "Polish at home",
      )
      await form.tellsUsAbout("Additional needs", "Has an EHCP")
      await form.tellsUsAbout("Anything else", "Loves canoeing")
    })

    expect(application).toMatchObject({
      dietaryNeeds: "Vegetarian",
      medicalIssues: "Asthma",
      behaviouralNeeds: "Shy at first",
      englishNotFirstLanguage: "Polish at home",
      additionalNeeds: "Has an EHCP",
      anythingElse: "Loves canoeing",
    })
  })
})
