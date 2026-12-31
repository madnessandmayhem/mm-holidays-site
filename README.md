# M+M Holidays site

The marketing and booking site for M+M Holidays, built with
[Astro](https://astro.build). The booking form is a React component, and
`functions/` holds the Netlify function that handles bookings.

## Run it

Use the Node version in `.nvmrc`.

```bash
yarn install
yarn dev
```

Open <http://localhost:9000>. `/booking?preview` shows the booking form. To send
the form, run `yarn functions` as well (it needs the usual secrets).

## Check it

```bash
yarn lint
yarn test
DEPLOY_URL=http://localhost:9000 yarn build
```

## Where things are

- `src/pages/`, `src/layouts/`, `src/components/*.astro`: the pages
- `src/content/`: the page text, in Markdown
- `src/constants/`: settings, including `ENABLE_BOOKING` and the camp dates in
  `site.json`
- `src/components/BookingForm.tsx`: the booking form
- `static/`: files served as they are

Netlify deploys `master` using `netlify.toml`.
