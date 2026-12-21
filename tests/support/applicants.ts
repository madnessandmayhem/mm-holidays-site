export type Applicant = {
  week: 1 | 2 | 3
  child: {
    firstName: string
    lastName: string
    addressLine1: string
    addressLine2: string
    city: string
    county: string
    postcode: string
    phone: string
    email: string
    dob: { day: string; month: string; year: string }
    sex: "Male" | "Female"
  }
  parent: {
    title: string
    firstName: string
    lastName: string
    phone: string
    email: string
  }
}

/**
 * A valid applicant: a 13 year old boy (school year 9, so Madness in 2027)
 * applying for Week 1. Override only what a scenario cares about.
 */
export const aMadnessBoy = (overrides: Partial<Applicant> = {}): Applicant => ({
  week: 1,
  child: {
    firstName: "Joe",
    lastName: "Webster",
    addressLine1: "1 High Street",
    addressLine2: "",
    city: "Northampton",
    county: "Northamptonshire",
    postcode: "NN1 1AA",
    phone: "07700 900111",
    email: "joe@example.com",
    dob: { day: "10", month: "3", year: "2013" },
    sex: "Male",
  },
  parent: {
    title: "Mrs",
    firstName: "Sue",
    lastName: "Webster",
    phone: "07700 900222",
    email: "sue@example.com",
  },
  ...overrides,
})

export const withDateOfBirth = (
  applicant: Applicant,
  day: string,
  month: string,
  year: string,
): Applicant => ({
  ...applicant,
  child: { ...applicant.child, dob: { day, month, year } },
})

/** Born 4 Jan 2009: turns 18 on the day bookings open, school year 13. */
export const anEighteenYearOld = (): Applicant =>
  withDateOfBirth(aMadnessBoy(), "4", "1", "2009")

/** Born 5 Jan 2009: one day short of 18, so still needs a parent/carer. */
export const aSeventeenYearOld = (): Applicant =>
  withDateOfBirth(aMadnessBoy(), "5", "1", "2009")

export const withSex = (
  applicant: Applicant,
  sex: "Male" | "Female",
): Applicant => ({ ...applicant, child: { ...applicant.child, sex } })
