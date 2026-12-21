import React from "react"
import { render, screen, within, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import BookingForm, { FormState } from "../../src/components/BookingForm"
import type { Applicant } from "./applicants"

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
  public completedWith: FormState | null = null

  static open(options: { restoring?: Partial<FormState> } = {}) {
    const page = new BookingFormPage()
    render(
      <BookingForm
        initialState={options.restoring ?? null}
        onComplete={state => {
          page.completedWith = state
        }}
      />,
    )
    return page
  }

  // ---- finding things ----------------------------------------------------

  private section(heading: RegExp | string) {
    const title = screen.getByRole("heading", { name: heading })
    return within(title.closest("section") as HTMLElement)
  }

  private textbox(section: ReturnType<typeof within>, label: string) {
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

  // ---- actions: choosing dates ------------------------------------------

  async chooseWeek(week: 1 | 2 | 3) {
    await this.user.click(this.radio("campChoice", String(week)))
  }

  async tickAlternativeWeek(week: 1 | 2 | 3) {
    await this.user.click(
      this.section("Select your dates").getByRole("checkbox", {
        name: `Week ${week}`,
      }),
    )
  }

  // ---- actions: child's details -----------------------------------------

  async fillInChildDetails(child: Applicant["child"]) {
    const s = this.section("Child's details")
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

  async enterDateOfBirth(dob: Applicant["child"]["dob"]) {
    const s = this.section("Child's details")
    await this.type(s.getByPlaceholderText("dd"), dob.day)
    await this.type(s.getByPlaceholderText("mm"), dob.month)
    await this.type(s.getByPlaceholderText("yyyy"), dob.year)
  }

  async clearChildField(label: string) {
    await this.user.clear(this.textbox(this.section("Child's details"), label))
  }

  // ---- actions: parent's details ----------------------------------------

  async fillInParentDetails(parent: Applicant["parent"]) {
    const s = this.section(/Parent\/carer details/)
    await this.type(this.textbox(s, "Title"), parent.title)
    await this.type(this.textbox(s, "First name"), parent.firstName)
    await this.type(this.textbox(s, "Surname"), parent.lastName)
    await this.type(this.textbox(s, "Phone"), parent.phone)
    await this.type(this.textbox(s, "Email"), parent.email)
  }

  async saysParentLivesAtADifferentAddress(address: {
    line1: string
    city: string
    county: string
    postcode: string
  }) {
    await this.user.click(this.radio("parentAddressSameAsChild", "no"))
    const s = this.section(/Parent\/carer details/)
    await this.type(this.textbox(s, "Line 1"), address.line1)
    await this.type(this.textbox(s, "Town/city"), address.city)
    await this.type(this.textbox(s, "County"), address.county)
    await this.type(this.textbox(s, "Postcode"), address.postcode)
  }

  // ---- actions: permissions, payment, declarations ----------------------

  async givesAllPhotoPermissions() {
    for (const field of [
      "generalPhotoPermission",
      "groupPhotoPermission",
      "idPhotoPermission",
    ]) {
      await this.user.click(this.radio(field, "yes"))
    }
  }

  async refusesPhotoPermission(kind: "general" | "group" | "id") {
    await this.user.click(this.radio(`${kind}PhotoPermission`, "no"))
  }

  async choosesToPay(amount: "Full" | "Deposit") {
    await this.user.click(this.radio("paymentAmount", amount))
  }

  async agreesToEverything() {
    await this.tick("Contact permission", "I agree")
    await this.tick("Young person declaration", "I agree")
    await this.tick(
      "Mobile phone declaration",
      "I agree to the mobile phone policy",
    )
    await this.tick(/Parent\/carer declaration/, "I agree")
  }

  async tick(sectionHeading: RegExp | string, label: string) {
    await this.user.click(
      this.section(sectionHeading).getByRole("checkbox", { name: label }),
    )
  }

  async submit() {
    await this.user.click(
      screen.getByRole("button", { name: /submit|loading/i }),
    )
  }

  /** The whole form, filled in correctly for this applicant. */
  async fillInEverythingFor(applicant: Applicant) {
    await this.chooseWeek(applicant.week)
    await this.fillInChildDetails(applicant.child)
    await this.fillInParentDetails(applicant.parent)
    await this.givesAllPhotoPermissions()
    await this.agreesToEverything()
  }

  // ---- things you can see -----------------------------------------------

  async seesErrorOn(text: string | RegExp) {
    expect(await screen.findAllByText(text)).not.toHaveLength(0)
  }

  seesNoErrors() {
    expect(screen.queryByText(/^This cannot be empty$|^Required$/)).toBeNull()
  }

  seesMessage(text: string | RegExp) {
    expect(screen.getByText(text)).toBeInTheDocument()
  }

  async seesInferredAgeGroup(ageGroup: string, schoolYear: number) {
    await waitFor(() =>
      expect(
        screen.getByText(new RegExp(`year ${schoolYear}`)),
      ).toBeInTheDocument(),
    )
    expect(
      screen.getByText(new RegExp(`${ageGroup} age group`)),
    ).toBeInTheDocument()
  }

  async seesTheApplicationAccepted() {
    await waitFor(() => expect(this.completedWith).not.toBeNull())
    await this.waitForSubmitButtonToSettle()
  }

  async seesTheSubmissionFail(message: string | RegExp) {
    expect(await screen.findByText(message)).toBeInTheDocument()
    await this.waitForSubmitButtonToSettle()
  }

  private async waitForSubmitButtonToSettle() {
    await screen.findByRole("button", { name: "Submit" })
  }

  seesParentSection() {
    return (
      screen.queryByRole("heading", { name: /Parent\/carer details/ }) !== null
    )
  }

  fullPaymentOptionCosts() {
    const label = screen.getByLabelText(/^Full \(£\d+\)/)
    return label.closest("label")?.textContent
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

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")
