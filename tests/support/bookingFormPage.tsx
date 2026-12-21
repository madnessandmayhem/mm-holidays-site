import React from "react"
import { render, screen, within, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import BookingForm, { FormState } from "../../src/components/BookingForm"
import type { Applicant } from "./applicants"

type Section = ReturnType<typeof within>

export type Declaration =
  | "recordKeeping"
  | "youngPerson"
  | "mobilePolicy"
  | "parentOrCarer"

export type LeftOut =
  | "parentDetails"
  | "generalPhotoPermission"
  | "groupPhotoPermission"
  | "idPhotoPermission"
  | Declaration

export type PhotoQuestion = "general" | "group" | "id"

const DECLARATIONS: Record<
  Declaration,
  { section: RegExp | string; label: string }
> = {
  recordKeeping: { section: "Contact permission", label: "I agree" },
  youngPerson: { section: "Young person declaration", label: "I agree" },
  mobilePolicy: {
    section: "Mobile phone declaration",
    label: "I agree to the mobile phone policy",
  },
  parentOrCarer: { section: /Parent\/carer declaration/, label: "I agree" },
}

/**
 * A "page object" for the booking form. Tests talk to it in the language of
 * the form ("choose week 2", "agree to the terms") and it is the only place
 * that knows about labels, roles and the DOM.
 */
export class BookingFormPage {
  private user = userEvent.setup({
    advanceTimers: jest.advanceTimersByTime,
    delay: null,
  })
  private unmount: () => void = () => undefined
  public completedWith: FormState | null = null

  /**
   * Opens the form. `prefilledByThePage` is what the booking page passes in
   * after a successful booking, so that "Book another child" keeps the
   * parent's details.
   */
  static open(options: { prefilledByThePage?: Partial<FormState> } = {}) {
    const page = new BookingFormPage()
    const { unmount } = render(
      <BookingForm
        initialState={options.prefilledByThePage ?? null}
        onComplete={state => {
          page.completedWith = state
        }}
      />,
    )
    page.unmount = unmount
    return page
  }

  /** Leave the page (e.g. close the tab) without submitting. */
  leaveThePage() {
    this.unmount()
  }

  // ---- finding things ---------------------------------------------------

  private section(heading: RegExp | string): Section {
    const title = screen.getByRole("heading", { name: heading })
    return within(title.closest("section") as HTMLElement)
  }

  private textbox(section: Section, label: string) {
    return section.getByRole("textbox", {
      name: new RegExp(`^${escapeRegExp(label)}`),
    })
  }

  private radio(fieldName: string, value: string) {
    const input = document.querySelector(
      `input[type=radio][name=${fieldName}][value=${value}]`,
    )
    if (input === null) {
      throw new Error(`No ${fieldName}=${value} radio on the page`)
    }
    return input as HTMLInputElement
  }

  private childSection() {
    return this.section("Child's details")
  }

  private parentSection() {
    return this.section(/Parent\/carer details/)
  }

  // ---- choosing dates ---------------------------------------------------

  async chooseWeek(week: 1 | 2 | 3) {
    await this.user.click(this.radio("campChoice", String(week)))
  }

  async tickAlternativeWeek(week: 1 | 2 | 3) {
    await this.user.click(this.alternativeWeekCheckbox(week))
  }

  private alternativeWeekCheckbox(week: 1 | 2 | 3) {
    return this.section("Select your dates").getByRole("checkbox", {
      name: `Week ${week}`,
    })
  }

  offersAlternativeWeek(week: 1 | 2 | 3) {
    return (
      this.section("Select your dates").queryByRole("checkbox", {
        name: `Week ${week}`,
      }) !== null
    )
  }

  alternativeWeekIsTicked(week: 1 | 2 | 3) {
    return (this.alternativeWeekCheckbox(week) as HTMLInputElement).checked
  }

  datesOfferedFor(week: 1 | 2 | 3): string {
    const label = this.radio("campChoice", String(week)).closest("label")
    return label?.textContent ?? ""
  }

  selectedWeek(): string {
    const checked = document.querySelector(
      "input[type=radio][name=campChoice]:checked",
    ) as HTMLInputElement
    return checked.value
  }

  // ---- child's details --------------------------------------------------

  async fillInChildDetails(child: Applicant["child"]) {
    const s = this.childSection()
    await this.type(this.textbox(s, "Child's first name"), child.firstName)
    await this.type(this.textbox(s, "Child's surname"), child.lastName)
    await this.type(this.textbox(s, "Line 1"), child.addressLine1)
    await this.type(this.textbox(s, "Line 2"), child.addressLine2)
    await this.type(this.textbox(s, "Town/City"), child.city)
    await this.type(this.textbox(s, "County"), child.county)
    await this.type(this.textbox(s, "Postcode"), child.postcode)
    await this.type(this.textbox(s, "Contact phone"), child.phone)
    await this.type(this.textbox(s, "Contact email"), child.email)
    await this.enterDateOfBirth(child.dob)
    await this.user.click(this.radio("gender", child.sex))
  }

  async chooseSex(sex: "Male" | "Female") {
    await this.user.click(this.radio("gender", sex))
  }

  async enterDateOfBirth(dob: Applicant["child"]["dob"]) {
    const s = this.childSection()
    await this.type(s.getByPlaceholderText("dd"), dob.day)
    await this.type(s.getByPlaceholderText("mm"), dob.month)
    await this.type(s.getByPlaceholderText("yyyy"), dob.year)
  }

  async clearChildField(label: string) {
    await this.user.clear(this.textbox(this.childSection(), label))
  }

  async typeIntoChildField(label: string, text: string) {
    await this.type(this.textbox(this.childSection(), label), text)
  }

  async fillsInFriendsAndYouthGroup(youthGroup: string, friendsWith: string) {
    const s = this.childSection()
    await this.type(
      this.textbox(s, "Church group attended (if any)"),
      youthGroup,
    )
    await this.type(this.textbox(s, "Friends with"), friendsWith)
  }

  childField(label: string): string {
    return (this.textbox(this.childSection(), label) as HTMLInputElement).value
  }

  // ---- parent's details -------------------------------------------------

  async fillInParentDetails(parent: Applicant["parent"]) {
    const s = this.parentSection()
    await this.type(this.textbox(s, "Title"), parent.title)
    await this.type(this.textbox(s, "First name"), parent.firstName)
    await this.type(this.textbox(s, "Surname"), parent.lastName)
    await this.type(this.textbox(s, "Phone"), parent.phone)
    await this.type(this.textbox(s, "Email"), parent.email)
  }

  parentField(label: string): string {
    return (this.textbox(this.parentSection(), label) as HTMLInputElement).value
  }

  async clearParentField(label: string) {
    await this.user.clear(this.textbox(this.parentSection(), label))
  }

  async saysParentIs(relationship: "Parent" | "Carer" | "Leader") {
    await this.user.click(this.radio("parentRelationshipToChild", relationship))
  }

  async saysParentLivesAtADifferentAddress(address: {
    line1: string
    line2?: string
    city: string
    county: string
    postcode: string
  }) {
    await this.user.click(this.radio("parentAddressSameAsChild", "no"))
    const s = this.parentSection()
    await this.type(this.textbox(s, "Line 1"), address.line1)
    await this.type(this.textbox(s, "Line 2"), address.line2 ?? "")
    await this.type(this.textbox(s, "Town/city"), address.city)
    await this.type(this.textbox(s, "County"), address.county)
    await this.type(this.textbox(s, "Postcode"), address.postcode)
  }

  seesParentSection() {
    return (
      screen.queryByRole("heading", { name: /Parent\/carer details/ }) !== null
    )
  }

  // ---- permissions, how they heard, payment, extras ---------------------

  async answersPhotoQuestion(question: PhotoQuestion, answer: "yes" | "no") {
    await this.user.click(this.radio(`${question}PhotoPermission`, answer))
  }

  async givesAllPhotoPermissions() {
    for (const question of ["general", "group", "id"] as const) {
      await this.answersPhotoQuestion(question, "yes")
    }
  }

  async ticksContactPermission(how: "Email" | "Phone" | "Post") {
    await this.tick("Contact permission", how)
  }

  async saysTheyHeardFrom(source: string) {
    await this.tick("How did you hear about M+M Holidays?", source)
  }

  async saysTheyHeardFromElsewhere(text: string) {
    const s = this.section("How did you hear about M+M Holidays?")
    await this.type(this.textbox(s, "Other"), text)
  }

  async choosesToPay(amount: "Full" | "Deposit") {
    await this.user.click(this.radio("paymentAmount", amount))
  }

  async asksForSiblingDiscount(siblingNames?: string) {
    await this.tick("Sibling discount", "Apply for sibling discount")
    if (siblingNames !== undefined) {
      await this.type(
        this.textbox(this.section("Sibling discount"), "Sibling names"),
        siblingNames,
      )
    }
  }

  async typesSiblingNamesThenChangesMind(siblingNames: string) {
    await this.asksForSiblingDiscount(siblingNames)
    await this.tick("Sibling discount", "Apply for sibling discount")
  }

  async asksForABursary() {
    await this.tick("Bursary", "Apply for a bursary")
  }

  async tellsUsAbout(
    topic:
      | "Dietary needs"
      | "Medical issues or disabilities"
      | "Behavioural/social needs"
      | "If English is not your child's first language"
      | "Additional needs"
      | "Anything else",
    text: string,
  ) {
    const box = screen.getByRole("textbox", {
      name: new RegExp(`^${escapeRegExp(topic)}`),
    })
    await this.type(box, text)
  }

  // ---- declarations -----------------------------------------------------

  async agreesTo(declaration: Declaration) {
    const { section, label } = DECLARATIONS[declaration]
    await this.tick(section, label)
  }

  async agreesToEverything(except: Array<LeftOut> = []) {
    for (const declaration of Object.keys(DECLARATIONS) as Declaration[]) {
      if (!except.includes(declaration)) {
        await this.agreesTo(declaration)
      }
    }
  }

  private async tick(sectionHeading: RegExp | string, label: string) {
    await this.user.click(
      this.section(sectionHeading).getByRole("checkbox", { name: label }),
    )
  }

  // ---- whole-form helpers -----------------------------------------------

  /**
   * The whole form, filled in correctly for this applicant, apart from
   * anything listed in `except`.
   */
  async fillInEverythingFor(
    applicant: Applicant,
    options: { except?: Array<LeftOut> } = {},
  ) {
    const except = options.except ?? []
    await this.chooseWeek(applicant.week)
    await this.fillInChildDetails(applicant.child)
    // (the form only asks for parent details from under 18s)
    if (!except.includes("parentDetails") && this.seesParentSection()) {
      await this.fillInParentDetails(applicant.parent)
    }
    for (const question of ["general", "group", "id"] as const) {
      if (!except.includes(`${question}PhotoPermission` as LeftOut)) {
        await this.answersPhotoQuestion(question, "yes")
      }
    }
    await this.agreesToEverything(except)
  }

  async submit() {
    await this.user.click(
      screen.getByRole("button", { name: /submit|loading/i }),
    )
  }

  // ---- things you can see -----------------------------------------------

  seesThatChildField(label: string) {
    return new FieldExpectation(this.textbox(this.childSection(), label))
  }

  seesThatParentField(label: string) {
    return new FieldExpectation(this.textbox(this.parentSection(), label))
  }

  async seesRequiredAgreementError(declaration: Declaration) {
    const { section, label } = DECLARATIONS[declaration]
    const checkbox = this.section(section).getByRole("checkbox", {
      name: label,
    })
    await waitFor(() =>
      expect(checkbox.closest("label")?.parentElement).toHaveTextContent(
        "Required",
      ),
    )
  }

  async seesRequiredPhotoQuestionError(question: PhotoQuestion) {
    const group = this.radio(`${question}PhotoPermission`, "yes").closest(
      "label",
    )?.parentElement?.parentElement
    await waitFor(() => expect(group).toHaveTextContent("Required"))
  }

  async seesDateOfBirthError(message: string) {
    expect(await this.childSection().findByText(message)).toBeInTheDocument()
  }

  async seesMessage(text: string | RegExp) {
    expect(await screen.findByText(text)).toBeInTheDocument()
  }

  seesTheInvalidFormWarning() {
    return screen.findByText(/Some fields are invalid/)
  }

  doesNotSeeTheInvalidFormWarning() {
    expect(screen.queryByText(/Some fields are invalid/)).toBeNull()
  }

  seesTheApplicationNotice() {
    expect(
      screen.getByText(
        /by clicking below you are applying for a place at M\+M/i,
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/The place is not yet confirmed/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/within 10 days/i)).toBeInTheDocument()
  }

  seesTheMobilePhonePolicy() {
    expect(
      screen.getByText(/Mayhem \(15-18s\) may use their phones at designated/),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        /Max \(9-11s\) and Madness \(12-14s\) are mobile phone free/,
      ),
    ).toBeInTheDocument()
  }

  async seesTheAgeGroupExplained(schoolYear: number, ageGroup: string) {
    const sentence = `This means your child is in year ${schoolYear} at school and so would be in the ${ageGroup} age group at M+M. Please contact us if that is incorrect.`
    expect(
      await screen.findByText(
        (_, el) => el?.tagName === "P" && el.textContent === sentence,
      ),
    ).toBeInTheDocument()
  }

  doesNotSeeAnAgeGroupExplained() {
    expect(screen.queryByText(/age group at M\+M/)).toBeNull()
  }

  paymentOption(amount: "Full" | "Deposit"): string {
    return (
      this.radio("paymentAmount", amount).closest("label")?.textContent ?? ""
    )
  }

  async seesTheSubmitButtonBusy() {
    const button = await screen.findByRole("button", { name: "Loading..." })
    expect(button).toBeDisabled()
  }

  async waitUntilSubmissionIsFinished() {
    await screen.findByRole("button", { name: "Submit" })
  }

  async seesTheApplicationAccepted() {
    await waitFor(() => expect(this.completedWith).not.toBeNull())
    await this.waitUntilSubmissionIsFinished()
  }

  seesTheApplicationNotAccepted() {
    expect(this.completedWith).toBeNull()
  }

  /** What the form has saved in the browser in case the tab is closed. */
  draftSavedInTheBrowser(): Partial<FormState> | null {
    const saved = window.localStorage.getItem("bookingform_v1")
    return saved === null ? null : JSON.parse(saved)
  }

  // ---- internals --------------------------------------------------------

  private async type(input: HTMLElement, text: string) {
    await this.user.clear(input)
    if (text !== "") {
      await this.user.click(input)
      await this.user.paste(text)
    }
  }
}

class FieldExpectation {
  constructor(private input: HTMLElement) {}

  async showsError(message: string | RegExp) {
    await waitFor(() =>
      expect(this.input.closest("label")).toHaveTextContent(message),
    )
  }

  hasValue(value: string) {
    expect(this.input).toHaveValue(value)
  }
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")
