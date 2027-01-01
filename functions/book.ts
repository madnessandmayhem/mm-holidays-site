import { SESClient, SendEmailCommand } from "@aws-sdk/client-ses"
import { google } from "googleapis"
import dotenv from "dotenv"
import * as Sentry from "@sentry/serverless"
import { renderCamperEmail, renderCampLeaderEmail } from "./results/email"
import { createColumns } from "./results/dataColumns"
import { appendRow } from "./results/sheets"
import {
  getCampFromSchoolYear,
  getPrice,
  getSchoolYear,
  newDate,
} from "../src/lib/camps"
import { reportError, SafeError } from "./results/reportError"
import type { Handler, HandlerEvent, HandlerResponse } from "@netlify/functions"

dotenv.config()

const getEnv = (name: string): string => {
  const val = process.env[name]
  if (val === undefined) {
    throw new SafeError(`Could not get envvar ${name}`)
  }
  return val
}

export interface Params {
  // section 1
  campChoice: "1" | "2" | "3"
  alternativeWeeks: string
  // section 2
  childFirstName: string
  childLastName: string
  childAddressLine1: string
  childAddressLine2: string
  childAddressCity: string
  childAddressCounty: string
  childPostcode: string
  childPhone: string
  childEmail: string
  childDobYear: string
  childDobMonth: string
  childDobDay: string
  gender: "Male" | "Female"
  youthGroup: string
  friendsWith: string
  // section 3
  title: string
  parentFirstName: string
  parentLastName: string
  parentRelationshipToChild: string
  parentAddressLine1: string
  parentAddressLine2: string
  parentAddressCity: string
  parentAddressCounty: string
  parentPostcode: string
  parentPhone: string
  parentEmail: string
  // section 4
  contactByEmail: boolean
  contactByPhone: boolean
  contactByPost: boolean
  acceptRecordKeeping: boolean
  // section 5
  generalPhotoPermission: boolean
  groupPhotoPermission: boolean
  idPhotoPermission: boolean
  // section 6
  heardSocialMedia: boolean
  heardMMWebsite: boolean
  heardBeenBefore: boolean
  heardFamilyMember: boolean
  heardChurch: boolean
  heardFriend: boolean
  heardOther: string
  // section 7
  paymentAmount: null | "Full" | "Deposit"
  // section 8
  dietaryNeeds: string
  medicalIssues: string
  behaviouralNeeds: string
  englishNotFirstLanguage: string
  additionalNeeds: string
  anythingElse: string
  // section 9
  childConfirmation: boolean
  mobileConfirmation: boolean
  // section 10
  parentConfirmation: boolean

  siblingDiscountNames: string
  wantBursary: boolean
}

export const handler: Handler = async (event, _context) => {
  try {
    const dsn = getEnv("SENTRY_DSN_BACKEND")
    Sentry.AWSLambda.init({ dsn })
    console.log(new Date().toISOString())
    console.log("handling booking")
    return await handleLogic(event)
  } catch (err) {
    reportError("Could not handle booking", err)
    return {
      body: "Error submitting. Please try again.",
      statusCode: 500,
    }
  }
}

export const handleLogic = async (
  event: HandlerEvent,
): Promise<HandlerResponse> => {
  const emailClient = new EmailClient({
    region: "eu-west-2",
    awsAccessKey: getEnv("MM_AWS_ACCESS_KEY"),
    awsSecretAccessKey: getEnv("MM_AWS_SECRET_ACCESS_KEY"),
  })

  const GOOGLE_SPREADSHEET_ID = getEnv("GOOGLE_SPREADSHEET_ID")
  const GOOGLE_CLIENT_EMAIL = getEnv("GOOGLE_CLIENT_EMAIL")
  const GOOGLE_PRIVATE_KEY = JSON.parse(getEnv("GOOGLE_PRIVATE_KEY"))
  if (event.body === null) {
    throw new SafeError("Event had empty body")
  }
  const params: Params = JSON.parse(event.body)

  if (params.acceptRecordKeeping === false) {
    return {
      statusCode: 400,
      body: "You must accept record keeping",
    }
  }

  if (params.childConfirmation === false) {
    return {
      statusCode: 400,
      body: "The child confirmation box must be ticked",
    }
  }

  if (params.mobileConfirmation === false) {
    return {
      statusCode: 400,
      body: "The mobile phone declaration box must be ticked",
    }
  }

  if (params.parentConfirmation === false) {
    return {
      statusCode: 400,
      body: "The parent confirmation box must be ticked",
    }
  }

  const confirmationEmailAddress =
    params.parentEmail !== ""
      ? params.parentEmail
      : params.childEmail !== ""
      ? params.childEmail
      : null
  // tslint:disable-next-line strict-type-predicates
  if (confirmationEmailAddress == null) {
    return { statusCode: 400, body: "Please provide an email" }
  }

  const columns = createColumns(params)

  try {
    console.log("appending row to google sheet")
    const sheetsClient = await getSheetsClient(
      GOOGLE_CLIENT_EMAIL,
      GOOGLE_PRIVATE_KEY,
    )
    const row = columns.map(c => {
      // a leading apostrophe makes sheets store the value as text: phone numbers
      // keep their leading zero, and answers are never run as formulas
      if (
        ["childHomePhone", "parentMobilePhone"].includes(c.id) ||
        looksLikeAFormula(c.value)
      ) {
        return `'${c.value}`
      }
      return c.value
    })
    await appendRow({
      sheetsClient,
      spreadsheetId: GOOGLE_SPREADSHEET_ID,
      row,
      tabName: "Raw Bookings",
      startColumn: "A",
      endColumn: "BF",
      startRow: 2,
    })
    await appendRow({
      sheetsClient,
      spreadsheetId: GOOGLE_SPREADSHEET_ID,
      row,
      tabName: "Bookings",
      startColumn: "B",
      endColumn: "BG",
      startRow: 2,
    })
  } catch (err) {
    reportError("Failed to append row to google sheet", err)
    return {
      statusCode: 500,
      body: "Could not store booking. Please contact bookings@madnessandmayhem.org.uk",
    }
  }
  const camperFullName = `${params.childFirstName} ${params.childLastName}`
  try {
    console.log("sending camper confirmation email!!!")
    const html = renderCamperEmail({
      week: params.campChoice,
      camperFullName,
      camperDob: `${params.childDobYear}-${params.childDobMonth}-${params.childDobDay}`,
      price: priceFor(params),
    })
    await emailClient.sendEmail({
      subject: "Your application for M+M Holidays has been received.",
      html,
      toAddresses: [confirmationEmailAddress],
    })
  } catch (err) {
    reportError("Failed to send camper confirmation email", err)
  }

  try {
    console.log("sending camp leader notification email")
    const html = renderCampLeaderEmail(columns)
    await emailClient.sendEmail({
      subject: `(${camperFullName}) New submission from booking form`,
      toAddresses: [
        "bookings@madnessandmayhem.org.uk",
        `week${params.campChoice}@madnessandmayhem.org.uk`,
      ],
      html,
    })
  } catch (err) {
    reportError("Failed to send camp leader notification email", err)
  }
  console.log("emails sent successfully!")
  return {
    statusCode: 200,
    body: "",
  }
}

/** The full price the booking form showed for this camper. */
const priceFor = (params: Params): number => {
  const dob = newDate(
    params.childDobYear,
    params.childDobMonth,
    params.childDobDay,
  )
  const camp = dob !== null ? getCampFromSchoolYear(getSchoolYear(dob)) : null
  return getPrice(camp, params.gender)
}

const looksLikeAFormula = (value: unknown) =>
  /^\s*[=+\-@]/.test(String(value ?? ""))

const getSheetsClient = async (
  googleClientEmail: string,
  googlePrivateKey: string,
) => {
  const jwtClient = new google.auth.JWT(
    googleClientEmail,
    undefined,
    googlePrivateKey,
    ["https://www.googleapis.com/auth/spreadsheets"],
  )
  //authenticate request
  await jwtClient.authorize()

  return google.sheets({ version: "v4", auth: jwtClient })
}

type SendEmailArgs = {
  toAddresses: Array<string>
  subject: string
  html: string
}

class EmailClient {
  private _sesClient: SESClient
  constructor(args: {
    region: string
    awsAccessKey: string
    awsSecretAccessKey: string
  }) {
    this._sesClient = new SESClient({
      region: args.region,
      credentials: {
        accessKeyId: args.awsAccessKey,
        secretAccessKey: args.awsSecretAccessKey,
      },
    })
  }

  async sendEmail(args: SendEmailArgs) {
    const { toAddresses, subject, html } = args
    const command = new SendEmailCommand({
      Destination: {
        ToAddresses: toAddresses,
      },
      Message: {
        Body: {
          Text: { Data: html },
          Html: { Data: html },
        },
        Subject: { Data: subject },
      },
      Source: "M+M Bookings <bookings@madnessandmayhem.org.uk>",
    })

    await this._sesClient.send(command)
  }
}
