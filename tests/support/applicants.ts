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
