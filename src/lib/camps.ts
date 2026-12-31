import { parse, isValid } from "date-fns"

export const YEAR_OF_CAMP = 2027

export const dayRegex = /^\d\d?$/
export const monthRegex = /^\d\d?$/
export const yearRegex = /^\d\d\d\d$/

export const newDate = (
  year: string,
  month: string,
  day: string,
): Date | null => {
  if (
    yearRegex.test(year) === false ||
    monthRegex.test(month) === false ||
    dayRegex.test(day) === false
  ) {
    return null
  }
  const dob = parse(`${year}-${month}-${day}`)
  if (isValid(dob) === false) {
    return null
  }
  // date-fns rolls impossible dates over (31st February becomes 3rd March,
  // month 13 becomes January), so check the date is the one that was typed.
  if (
    dob.getFullYear() !== Number(year) ||
    dob.getMonth() + 1 !== Number(month) ||
    dob.getDate() !== Number(day)
  ) {
    return null
  }
  return dob
}

export const getSchoolYear = (dob: Date): number => {
  let birthYear = dob.getFullYear()
  if (dob.getMonth() < 8) {
    birthYear -= 1
  }
  // birthYear tells us the academic year they were born in
  const schoolYear = YEAR_OF_CAMP - birthYear - 6
  return schoolYear
}

type CampType = "Max" | "Madness" | "Mayhem" | "Ineligible"

export const getCampFromSchoolYear = (schoolYear: number): CampType => {
  if (schoolYear >= 4 && schoolYear <= 6) {
    return "Max"
  } else if (schoolYear >= 7 && schoolYear <= 9) {
    return "Madness"
  } else if (schoolYear >= 10 && schoolYear <= 13) {
    return "Mayhem"
  } else {
    return "Ineligible"
  }
}

export const getPrice = (
  camp: CampType | null,
  gender: "Male" | "Female",
): number => {
  if (camp === null || camp === "Ineligible") {
    return 320
  }
  if (camp === "Mayhem" && gender === "Male") return 255
  return 320
}
