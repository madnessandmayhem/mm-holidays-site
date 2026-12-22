# M+M Holidays site, in Astro

A port of the Gatsby site that lives alongside it. The Gatsby site is still the
one that is deployed.

## Run it

Astro needs a newer Node than the Gatsby site: use the version in `astro/.nvmrc`.
From the repository root, then in `astro/`:

```bash
yarn install
cd astro && yarn install
DEPLOY_URL=http://localhost:9000 yarn dev
```

Open <http://localhost:9000>. `/booking?preview` shows the booking form. To send
the form, run `yarn functions` in the root as well (it needs the usual secrets).

## What is shared with the Gatsby site

Change these once and both sites follow:

- `src/content/` and `src/images/`
- `src/constants/` (including `ENABLE_BOOKING`, and camp dates in `site.json`)
- `src/components/BookingForm.tsx` and the field components it uses
- `static/` and `functions/`

Layout, header, footer and page styles exist twice until Gatsby is removed: once
in `src/` (React) and once in `astro/src/` (`.astro`). The booking page's pricing
table and thank-you screen are also in both.

## Checking the two still match

Needs Chromium via a globally available `playwright`, plus Python with Pillow and
NumPy.

```bash
tools/parity/run.sh /tmp/parity
```

It builds both sites with booking closed and open, captures every page at widths
either side of each breakpoint, and compares text, element positions and styles,
`<head>` tags and screenshots. It toggles `ENABLE_BOOKING` while it runs and puts
it back afterwards.

## Deploying

`netlify.toml` here is for a Netlify site whose base directory is `astro/`. It
has not been tried on Netlify.
