# Oroskin Admin

The admin portal of the Oroskin online shop: a browser app (front end only) for the people who run the shop.
It reads its data from the Oroskin API in `../oro-skin-api` and has no data of its own.

This is the first version. It is read-only: it shows what the admin endpoints of the API return today.

## Run

You need Node (built and tested with Node 26), npm, and the API running at http://localhost:4000 (see `../oro-skin-api/README.md`).

```bash
npm install
cp .env.example .env   # optional: the default already points at http://localhost:4000/api
npm run dev            # http://localhost:5173
```

Sign in with the admin account the API's seed creates (`ADMIN_EMAIL` and `ADMIN_PASSWORD` in the API's `.env`).

The dev server must run on port 5173 and you must open it as `http://localhost:5173`:

- The API allows exactly one browser origin (`ADMIN_ORIGIN` in the API's `.env`, `http://localhost:5173` by
  default). The port is fixed in `vite.config.ts`; if it is taken, the server stops with
  `Port 5173 is already in use` rather than moving to another port. Find the process that holds it with
  `lsof -nP -iTCP:5173 -sTCP:LISTEN`, stop it, and start again.
- The sign-in cookies are `SameSite=Lax`. They are sent because the portal and the API are on the same site
  (`localhost`). Opening the portal as `http://127.0.0.1:5173` breaks sign-in. In production the portal and the
  API must share a site as well (for example `admin.example.com` and `api.example.com`).

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 5173 |
| `npm run build` | Type check, then build to `dist/` |
| `npm run preview` | Serve the build on port 5173 |
| `npm run typecheck` | TypeScript only |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (Vitest), once |
| `npm run test:watch` | Unit tests in watch mode |

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:4000/api` | The base URL of the API. Not a secret: it is part of the bundle. |

There is no other configuration, and there must never be a key or a secret here: everything in a front end is
public.

## Screens

- **Sign in.** Email and password. Errors from the API are shown in the form.
- **Dashboard.** The numbers of `GET /admin/summary` (revenue, orders, customers, products, newsletter
  subscribers, contact messages) and the eight latest orders.
- **Orders.** The latest 200 orders with search (order id, name, email, tracking number), a status filter and
  sorting on every column. Search, filter and sort are kept in the address bar. One order opens a detail view:
  items, charges, discount codes, customer, shipping address, delivery and tracking, note and extra fields.
- **Customers.** Every customer with search. One customer opens a detail view: profile, rewards, and that
  customer's orders among the latest 200.
- **Users.** Every sign-in account: email, name, role, active sessions, created.

The sidebar starts open on a desktop and closed on a tablet (below 1024px); the menu button in the top bar
opens it. Below 768px it opens as a sheet.

Every screen has a loading, an empty and an error state. The error state shows the API's message and the
request id.

## Rules

These come from the API and are not up for debate.

1. **Only `/api/auth/*` and `/api/admin/*`.** Every other route of the API is for the storefront's server and
   needs a service key. That key must never reach a browser, so the portal never calls those routes.
2. **The session is the API's HttpOnly cookies** (`access_token`, `refresh_token`). Every request is sent with
   `credentials: 'include'`. The code never reads, stores or sends a token: no `localStorage`, no
   `sessionStorage`, no `Authorization` header. ESLint refuses both storage globals.
3. **Who is signed in** comes from `GET /auth/me`. When a call answers 401, the client calls
   `POST /auth/refresh` once and tries the call once more. Calls that fail at the same time share one refresh,
   because the API replaces the refresh token on every use. If the refresh is refused, the user lands on the
   sign-in page.
4. **Admins only.** An account with another role is signed out with a clear message. This is checked after
   sign-in, on the first load, and whenever a data call answers 403.
5. **One error shape.** The API answers `{ error, message, statusCode, requestId, details }`. The portal shows
   `message`. 401, 403, 429 and a network failure all have a readable message. A 429 names the wait when the
   browser can read `Retry-After`.
6. **Money is an integer in minor units** (12500 is $125.00) and **dates are ISO strings**. Format them with
   `src/lib/format.ts` only. A calendar day (`YYYY-MM-DD`) is formatted in UTC so it never shows the day before.
7. **API answers are checked with Zod** (`src/lib/schemas.ts`). The schemas are written by hand from the API's
   `openapi.generated.json` and its Zod schemas. Extra fields are allowed, so the API can grow without breaking
   the portal. When the API changes a shape, change the schema here too.

## Layout

```
src/
  lib/
    env.ts           VITE_API_URL
    http.ts          fetch with cookies, the 401 refresh and retry, ApiError
    api.ts           one typed function per API call
    schemas.ts       Zod schemas of the API answers
    format.ts        money, dates, numbers
    orders.ts        search, filter and sort helpers
    query-client.ts  TanStack Query defaults and query keys
  auth/              who is signed in, the admin-only rule (session.ts) and the route guard
  hooks/             one query hook per resource (summary, orders, customers, users)
  components/        layout, shared states, tables; ui/ holds the shadcn/ui components
  pages/             one file per screen
```

To add a write call later: add a typed function to `src/lib/api.ts`, then a mutation next to the query hook of
that resource in `src/hooks/`.

## What is next

Not in this version, because the API has no admin endpoints for them yet (the sidebar says so too):

- **Products**: list, create, edit, stock, images.
- **Content**: site settings, pages, articles.
- **Order changes**: set a status, add a tracking number and an expected delivery day.
- Reading one order or one customer directly, and paging through more than the latest 200 orders.
- The customer's addresses, subscriptions and wishlist. The API serves them under `/api/customers/:id/...`,
  which the portal may not call (rule 1); they need a copy under `/api/admin/`.
- Newsletter subscribers and contact messages, which today are only counted on the dashboard.

## Known gaps

- The dashboard's revenue is the API's sum of all order totals under one currency code. Orders in another
  currency are added as they are, so the number is only right while every order uses the same currency.
- The app is one JavaScript chunk (about 180 kB gzipped). Split the routes when it grows.
- The API's CORS setup does not expose `Retry-After` or `X-Request-Id` to browser code. A 429 still shows the
  API's message, but without the wait. The request id still shows because it is also in the error body.
