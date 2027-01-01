# M+M Holidays site

Astro marketing/booking site (the booking form is a React island in TypeScript), with the booking handler in `functions/` (Netlify functions) that writes to Google Sheets and sends emails.

## Commands

- `yarn lint` – runs `astro check`, ESLint and Prettier checks (including `tests/`). CI runs this; it must pass.
- `yarn test` – runs the Jest integration tests in `tests/`. CI runs this too; it must pass.
- `yarn format` – fixes Prettier formatting. Run it before committing.
- `yarn dev` – dev server on port 9000.
- `yarn build` – production build (needs `DEPLOY_URL` set, e.g. `DEPLOY_URL=http://localhost:9000`).

## Your job after pushing: get the PR green

Pushing is not the end of a task. After every push to a PR branch:

1. Watch the PR's GitHub Actions run (`gh api repos/madnessandmayhem/mm-holidays-site/actions/runs?branch=<branch>`, then the job logs) until it finishes.
2. If it fails, read the logs, fix the cause, run `yarn lint` locally and push again. Repeat until it is green.
3. Never skip, disable or delete a failing check or test to get green. Fix the code or the test.
4. Only tell the user the work is done once CI is green on the latest commit. Say so explicitly, or say what is still red and why.

Run `yarn lint` and `yarn test` locally before every push so CI failures are rare.

## Test changes on a deploy preview

Once a change is pushed, open a pull request (no need to ask) and test it on its Netlify deploy preview. For booking changes, submit a test application with a `TEST` first name and `success@simulator.amazonses.com` as the email. It writes to the real spreadsheet and emails camp leaders, so keep it to what the change needs and say which rows to delete.

## Repo notes

- Branch protection requires the `build` CI check to pass before merging to `master`. Do not try to work around it.
- `ENABLE_BOOKING` in `src/constants/index.ts` controls whether the booking form is shown (`/booking/?preview` always shows it).
- `GOOGLE_SPREADSHEET_ID` and other secrets are Netlify environment variables, not in the repo.
- Camp dates live in `campWeeks` in `src/constants/site.json`. The booking form's dates are in `src/components/BookingForm.tsx`; the school-year calculation and prices, shared by the form and the confirmation email, are in `src/lib/camps.ts`. These must be rolled forward each year, along with the "balance due" dates in the form, email and Terms & Conditions.

## Tests

- Server tests for `functions/book.ts` live in `tests/server/` (node environment). Google Sheets, SES and Sentry are faked in `tests/support/fakeBackend.ts`; use `theBookingFunction`, `theSpreadsheet`, `theEmailsSent` and `outages` rather than touching mocks directly.
- Booking form tests live in `tests/booking/` and are written BDD-style: test files read like plain English (`form.fillInEverythingFor(aMadnessBoy())`, `form.submit()`, then assert on `fakeBookingServer.requests`).
- Never call Testing Library directly in a test file. Add a method to the page object in `tests/support/bookingFormPage.tsx` instead; builders for applicants are in `tests/support/applicants.ts`.
- The clock is pinned to 4 January 2027 in `tests/setup.ts`. When rolling the form forward a year, update that date and the dates of birth in the age-group tests.
- To record a known bug in a test, use `it.failing` with a comment explaining it; once the bug is fixed the test turns red, so remove `.failing`.
