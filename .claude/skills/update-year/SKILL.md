---
name: update-year
description: Roll the site and booking form forward to next year's holidays. Use for "update year" or the annual booking update.
---

# Update year

Ask for the three week dates, prices, balance-due date and bookings-open date. Don't guess them.

Find every mention: `grep -rnE "20[0-9]{2}" src functions tests` (and the previous year's number on its own).

Easy to miss:

- `functions/results/dataColumns.ts`: `campDate`, used for "age on holiday" in the sheet.
- `src/lib/camps.ts`: `YEAR_OF_CAMP` (used to work out school years) and `getPrice` (used by the form and the confirmation email).
- Week dates are in both `constants/site.json` and `BookingForm.tsx`.
- Balance-due date: form, email and Terms & Conditions.
- Tests: the pinned date in `tests/setup.ts` and dates of birth, including in `tests/support/`.

Before opening bookings (`ENABLE_BOOKING`):

- Spreadsheet: share it with the service account **and** let that account edit protected ranges. Missing this gave a 500 on every booking.
- Netlify: check `GOOGLE_SPREADSHEET_ID` points at this year's sheet, then redeploy (functions only pick up changes on deploy).
- Submit a test booking at `/booking/?preview` with a `TEST` name, check the `Bookings` tab, then delete the rows. It writes to the sheet and emails camp leaders, so ask first.
