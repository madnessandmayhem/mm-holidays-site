import { BookingFormPage } from "../support/bookingFormPage"
import { fakeBookingServer } from "../support/fakeBookingServer"
import { aMadnessBoy } from "../support/applicants"

beforeEach(() => fakeBookingServer.reset())

describe("The request sent to the booking function", () => {
  // The booking function turns this into a spreadsheet row, so renaming or
  // dropping a field here silently breaks the sheet. Every field is checked.
  it("contains everything the family entered, under the expected names", async () => {
    const form = BookingFormPage.open()

    await form.fillInEverythingFor(aMadnessBoy({ week: 3 }))
    await form.tickAlternativeWeek(1)
    await form.fillsInFriendsAndYouthGroup("St Peter's", "Sam Smith")
    await form.saysParentIs("Carer")
    await form.saysParentLivesAtADifferentAddress({
      line1: "5 Low Road",
      line2: "Flat 2",
      city: "Leicester",
      county: "Leicestershire",
      postcode: "LE1 1AA",
    })
    await form.ticksContactPermission("Email")
    await form.answersPhotoQuestion("group", "no")
    await form.saysTheyHeardFrom("Church")
    await form.saysTheyHeardFromElsewhere("A poster")
    await form.choosesToPay("Deposit")
    await form.asksForSiblingDiscount("Amy Webster")
    await form.asksForABursary()
    await form.tellsUsAbout("Dietary needs", "Vegetarian")
    await form.tellsUsAbout("Medical issues or disabilities", "Asthma")
    await form.tellsUsAbout("Behavioural/social needs", "Shy at first")
    await form.tellsUsAbout(
      "If English is not your child's first language",
      "Polish at home",
    )
    await form.tellsUsAbout("Additional needs", "Has an EHCP")
    await form.tellsUsAbout("Anything else", "Loves canoeing")
    await form.submit()
    await form.seesTheApplicationAccepted()

    expect(fakeBookingServer.requests).toHaveLength(1)
    expect(fakeBookingServer.lastApplication).toEqual({
      campChoice: "3",
      alternativeWeeks: "1",
      childFirstName: "Joe",
      childLastName: "Webster",
      childAddressLine1: "1 High Street",
      childAddressLine2: "",
      childAddressCity: "Northampton",
      childAddressCounty: "Northamptonshire",
      childPostcode: "NN1 1AA",
      childPhone: "07700 900111",
      childEmail: "joe@example.com",
      // (number inputs, so Formik sends these as numbers although the
      // server's Params type says strings; the server copes with both)
      childDobYear: 2013,
      childDobMonth: 3,
      childDobDay: 10,
      gender: "Male",
      youthGroup: "St Peter's",
      friendsWith: "Sam Smith",
      title: "Mrs",
      parentFirstName: "Sue",
      parentLastName: "Webster",
      parentRelationshipToChild: "Carer",
      parentAddressLine1: "5 Low Road",
      parentAddressLine2: "Flat 2",
      parentAddressCity: "Leicester",
      parentAddressCounty: "Leicestershire",
      parentPostcode: "LE1 1AA",
      parentPhone: "07700 900222",
      parentEmail: "sue@example.com",
      contactByEmail: true,
      contactByPhone: false,
      contactByPost: false,
      acceptRecordKeeping: true,
      generalPhotoPermission: true,
      groupPhotoPermission: false,
      idPhotoPermission: true,
      heardSocialMedia: false,
      heardMMWebsite: false,
      heardBeenBefore: false,
      heardFamilyMember: false,
      heardChurch: true,
      heardFriend: false,
      heardOther: "A poster",
      paymentAmount: "Deposit",
      dietaryNeeds: "Vegetarian",
      medicalIssues: "Asthma",
      behaviouralNeeds: "Shy at first",
      englishNotFirstLanguage: "Polish at home",
      additionalNeeds: "Has an EHCP",
      anythingElse: "Loves canoeing",
      childConfirmation: true,
      mobileConfirmation: true,
      parentConfirmation: true,
      siblingDiscountNames: "Amy Webster",
      wantBursary: true,
    })
  })

  it("is sent as JSON to the Netlify booking function with POST", async () => {
    const form = BookingFormPage.open()

    await form.fillInEverythingFor(aMadnessBoy())
    await form.submit()
    await form.seesTheApplicationAccepted()

    expect(fakeBookingServer.requests.map(r => [r.method, r.url])).toEqual([
      ["POST", "/.netlify/functions/book"],
    ])
  })
})
