// The interactive part of the booking page: the form, then the thank-you
// screen. The form itself is shared with the Gatsby site.
import React, { useEffect, useState, type FC } from "react"
import styled from "styled-components"

import BookingForm from "../../../src/components/BookingForm"
import type { FormState } from "../../../src/components/BookingForm"
import Button from "../../../src/components/Button"
import RemarkText from "../../../src/components/RemarkText"
import { ENABLE_BOOKING, MOBILE_WIDTH } from "../../../src/constants"

const Column = styled.div`
  display: flex;
  flex-flow: column nowrap;
  align-items: center;
  & > * {
    max-width: ${MOBILE_WIDTH}px;
  }
  & h2 {
    font-family: Raleway;
    font-weight: 700;
  }
`

const PricingTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 1em;

  th,
  td {
    border: 1px solid #ddd;
    padding: 0.75em;
    text-align: center;
  }

  th {
    background-color: #f5f5f5;
    font-weight: 600;
  }

  td:first-child {
    font-weight: 600;
    text-align: left;
  }
`

const Footnote = styled.p`
  font-size: 1em;
  margin-bottom: 2em;
`

const BookingPage: FC<{ introHtml: string }> = ({ introHtml }) => {
  const [booked, setBooked] = useState(false)
  const [previousState, setPreviousState] = useState<FormState | null>(null)
  const previewEnabled =
    new URLSearchParams(window.location.search).get("preview") !== null
  const showBookings = ENABLE_BOOKING || previewEnabled

  // The page heading is part of the static page, outside this component.
  useEffect(() => {
    const title = document.querySelector("[data-hero-title]")
    if (title) title.textContent = booked ? "Thanks!" : "Book your place"
  }, [booked])

  if (booked) {
    return (
      <>
        <h2>Thank you for applying to M+M 2027!</h2>
        <p>
          We&apos;ve received your application. Please check your inbox for a
          confirmation email and{" "}
          <a href="mailto:bookings@madnessandmayhem.org.uk">contact us</a> if
          you do not receive one within the next 24 hours. Before contacting us,
          please also check your spam folder.
        </p>
        <p>
          <Button onClick={() => setBooked(false)}>Book another child</Button>
        </p>
      </>
    )
  }

  if (!showBookings) {
    return (
      <p style={{ marginBottom: "5em", marginTop: "1em" }}>
        Bookings will open in January!
      </p>
    )
  }

  return (
    <Column>
      <RemarkText innerHTML={introHtml} />
      <PricingTable>
        <thead>
          <tr>
            <th></th>
            <th>Max (9-11)</th>
            <th>Madness (12-14)</th>
            <th>Mayhem (15-18)</th>
          </tr>
        </thead>
        <tbody>
          {[1, 2, 3].map(week => (
            <tr key={week}>
              <td>Week {week}</td>
              <td>£320</td>
              <td>£320</td>
              <td>£320 (girls) / £255* (boys)</td>
            </tr>
          ))}
        </tbody>
      </PricingTable>
      <Footnote>
        *Mayhem boys will be accommodated in bell tents. To reflect that the
        boys will be camping, the price is reduced to £255 for Mayhem boys. Full
        details can be found <a href="/mayhem">here</a>.
      </Footnote>
      <BookingForm
        onComplete={formState => {
          setPreviousState(formState)
          setBooked(true)
        }}
        initialState={
          previousState !== null
            ? {
                title: previousState.title,
                parentFirstName: previousState.parentFirstName,
                parentLastName: previousState.parentLastName,
                parentRelationshipToChild:
                  previousState.parentRelationshipToChild,
                parentAddressLine1: previousState.parentAddressLine1,
                parentAddressLine2: previousState.parentAddressLine2,
                parentAddressCity: previousState.parentAddressCity,
                parentAddressCounty: previousState.parentAddressCounty,
                parentPostcode: previousState.parentPostcode,
                parentEmail: previousState.parentEmail,
              }
            : null
        }
      />
    </Column>
  )
}

export default BookingPage
