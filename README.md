# Oroskin Admin

The admin portal of the Oroskin online shop: a browser app (front end only) for the people who run the shop.
It reads its data from the Oroskin API in `../oro-skin-api` and has no data of its own.

This is the second version. It reads orders, customers, products, pages, the site settings, the accounts and the
audit log, and it changes orders (status, tracking, delivery day, notes on the timeline), products (texts, tags, badges), variants
(price, stock, on sale), pages and the site settings. Every change goes through the API's admin endpoints and
is written to the API's audit log.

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
- **Dashboard.** The numbers of `GET /admin/summary` and the eight latest orders. "Revenue" counts the orders
  in the site's currency only. When the shop has orders in more than one currency, a table shows the revenue
  and the number of orders per currency: amounts in different currencies are never added together.
- **Orders.** Every order, 25 per page, newest first (`GET /admin/orders/search`). The API does the search
  (order id, email, names, tracking number), the status filter and the paging; all three are in the address
  bar. There is no column sorting any more: the API answers newest first only.
  - One order (`GET /admin/orders/:id`): items, charges, discount codes, customer, shipping address,
    delivery, note and extra fields, and a form to change it (`PATCH /admin/orders/:id`).
  - **Status.** The menu offers only the moves the API allows: pending to processing, in transit, delivered
    or cancelled; processing to in transit, delivered or cancelled; in transit to delivered. Delivered and
    cancelled are final. Cancelling asks for confirmation and says that the stock goes back on sale.
  - **Tracking number** (up to 64 characters, empty for none) and **expected delivery** (a day, empty for
    none) can change in any status.
  - Only the fields that differ are sent. A refusal (400, 409) shows the API's own sentence next to the form.
  - **Timeline.** The order's `events`, oldest first, as the customer sees them on the order page and the
    track-order page: a marker per type, the title, the detail (the tracking number of a tracking step),
    the location and the local date and time (the exact moment with its time zone is in the tooltip). A
    type the portal does not know shows as a plain line. A new status or tracking number writes its own
    step: it comes back in the answer of the save and shows at once.
  - **Add a note** (`POST /admin/orders/:id/events`): a title (up to 200 characters, with a counter near
    the limit), a detail (up to 1000), a location (up to 200) and "happened at". The customer sees the
    note, and the API has no route to change or remove one. See "Time typed by the admin".
- **Customers.** Every customer with search in the browser. One customer (`GET /admin/customers/:id`): the
  profile, the rewards, the saved addresses (`.../addresses`) and every order of the account (`.../orders`).
  Read-only: the API has no route that changes a customer.
- **Products.** The catalogue, 25 per page, searched by the API (`GET /admin/products`): thumbnail, title,
  type, price range, total stock and whether it is on sale. A thumbnail shows only when the image URL is
  absolute (`https://...`): a path such as `/images/x.webp` belongs to the storefront's domain, which the
  portal does not know, so those rows show a placeholder.
  - One product: a form for the title, subtitle, vendor, type, tags and badges (chips: Enter or a comma adds
    one) and the description (`PATCH /admin/products/:handle`).
  - The description is HTML and the shop shows it exactly as written. The portal shows a **text preview**
    only: the HTML is parsed in a separate, inert document and only its words are read back. Typed HTML is
    never put into the page.
  - **Variants**: each row is its own small form for the price, the compare-at price (empty for none), the
    stock (the new number, not a difference) and the on-sale switch
    (`PATCH /admin/products/:handle/variants/:variantId`). Prices are typed as amounts ("12.50") and sent
    in minor units (1250): see "Money typed by the admin".
- **Pages** (Content). The list of pages, and an editor for one page (`GET` and `PUT /admin/pages/:slug`):
  the title, the SEO fields when the page has them, and the sections in order. A section can move up or
  down, be removed (with confirmation), and have its content edited as JSON. A parse error shows under the
  editor and saving is off while any open editor is invalid. A section cannot be added here.
- **Site settings** (Content). The whole site object as JSON (`GET` and `PUT /admin/site`), with a warning and
  a confirmation: saving changes the live shop at once (announcement bar, menus, footer, currency, delivery
  charge and tax). The API checks the required fields and its refusal is shown.
- **Audit log.** Every change made through the admin API, 25 per page, newest first: when, who, the action,
  the target (a link to its screen) and each changed field as "before → after". The API writes long texts
  and whole objects as "changed" only. A note added to a timeline is "Timeline note added" (`order.event`),
  linked to its order.
- **Users.** Every sign-in account: email, name, role, active sessions, created.

The sidebar starts open on a desktop and closed on a tablet (below 1024px); the menu button in the top bar
opens it. Below 768px it opens as a sheet.

On every screen:

- **Loading, empty and error states.** The error state shows the API's message and the request id. An id that
  has no order, customer, product or page shows "not found" with a way back.
- **List state is in the address bar** (search, status, page), so the back button, a reload and a shared link
  keep it. A search is sent after a short pause, not on every letter, and goes back to page 1.
- **Unsaved changes are guarded.** Leaving a screen with changes that are not saved asks first, and closing or
  reloading the tab shows the browser's own question.
- **A save tells its result**: a short message in the corner when it worked, and the API's message next to the
  form (and in the corner) when it did not. After a save the form starts again from the API's answer; nothing
  is shown as saved before the API has said so.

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
   `message`; when a 400 has several validation messages (`details`) it shows them all. 401, 403, 429 and a
   network failure all have a readable message. A 429 names the wait from the `Retry-After` header ("Try
   again in 14 minutes"), which the API's CORS setup lets the browser read, like `X-Request-Id`.
6. **Money is an integer in minor units** (12500 is $125.00) and **dates are ISO strings**. Format them with
   `src/lib/format.ts` only. A calendar day (`YYYY-MM-DD`) is formatted in UTC so it never shows the day before.
7. **API answers are checked with Zod** (`src/lib/schemas.ts`). The schemas are written by hand from the API's
   `openapi.generated.json` and its Zod schemas. Extra fields are allowed, so the API can grow without breaking
   the portal. When the API changes a shape, change the schema here too. A field the API added later has a
   default (an order's `events` is `[]` and `cancelled` is false), so an older API still works.
8. **Writes send only what changed.** A `PATCH` body holds the fields that differ and nothing else (the API
   refuses an empty body and unknown fields). The save button is off while nothing differs.
9. **A page and the site settings go back whole and untouched.** `PUT` replaces the stored JSON, and the API
   keeps keys it does not know and the order of the keys, because the storefront owns these shapes. So the
   portal sends back the object it read, changed only where the admin edited (`src/lib/content.ts`), and reads
   these two answers as raw JSON instead of a Zod copy (`raw: true` in `src/lib/http.ts`).
10. **The API decides.** The allowed status moves and the field limits are copied here only to offer the right
    choices and catch typing mistakes early. The API's answer is what counts and what is shown.
11. **A cancelled order is `status: 'cancelled'`.** The admin answers carry the real status, and the badge,
    the status menu and the list filter read only that. `cancelled: true` comes with it (the storefront's
    answers need it, because they show such an order as `pending`); the portal does not decide anything
    from it.

## Money typed by the admin

The API takes prices as integers in minor units. `src/lib/money.ts` turns what is typed into that number by
working on the digits of the text, never by multiplying a decimal number (in floating point `19.99 * 100` is
`1998.9999999999998`).

| Typed | Sent |
| --- | --- |
| `12`, `12.`, `12.0`, `12.00` | 1200 |
| `12.5`, `12.50` | 1250 |
| `0.07` | 7 |
| `.5` | 50 |
| `1,234.56` | 123456 |

Refused, with a sentence under the row: an empty price, a negative amount, anything that is not a plain
amount (`$12`, `1e3`, `12 50`), commas that are not thousands separators (`12,5`), more decimals than the
currency has (`12.345` is refused, never rounded), and an amount above 21,474,836.47 (the API's limit).
The number of decimals follows the site's currency (2 for USD, 0 for JPY), which the portal reads from
`GET /admin/summary`.

## Time typed by the admin

"Happened at" is a date and time in the admin's own time zone (a `datetime-local` field). The API wants
ISO 8601 with `Z` or an offset, so `src/lib/order-events.ts` sends the same clock time with the zone's
offset behind it. The text is never passed through `new Date(text)`.

| Typed | Zone | Sent | The moment in UTC |
| --- | --- | --- | --- |
| (empty) | any | nothing: the API uses now | |
| `2026-12-02 09:15` | UTC | `2026-12-02T09:15:00Z` | 09:15 on Dec 2 |
| `2026-11-29 00:05` | India, +05:30 | `2026-11-29T00:05:00+05:30` | 18:35 on Nov 28 |
| `2026-12-31 23:30` | New York, -05:00 | `2026-12-31T23:30:00-05:00` | 04:30 on Jan 1 |

- The field starts empty and empty means now. The portal does not fill in the time of the moment the
  screen was opened: that time would be stale, and cut to the minute it could land before a step saved
  seconds earlier.
- The offset is the one of the day typed, not of today (summer time).
- Refused before anything is sent: a time before the order was placed, and a time in the future (checked
  when the form is sent). The API checks both again and its sentence shows next to the form.
- A date and time shown by the portal is in the viewer's time zone. On the timeline each one is a
  `<time datetime>` element with the exact moment in its `title`.

## Layout

```
src/
  lib/
    env.ts           VITE_API_URL
    http.ts          fetch with cookies, the 401 refresh and retry, ApiError, raw answers
    api.ts           one typed function per API call, reads and writes
    schemas.ts       Zod schemas of the API answers
    format.ts        money, dates, numbers for display
    money.ts         money and stock typed by the admin, to minor units and back
    order-status.ts  the order statuses and the allowed moves
    order-events.ts  the timeline: sorting, the note form's checks, local date-time to ISO with its offset
    content.ts       editing a page or the site object without losing unknown keys; JSON parsing
    products.ts      price range, stock, thumbnail, labels, the HTML text preview
    audit.ts         audit values as text, the screen an entry links to
    paging.ts        page numbers
    orders.ts        names and status labels; the customer list filter
    query-client.ts  TanStack Query defaults and query keys
  auth/              who is signed in, the admin-only rule (session.ts) and the route guard
  hooks/             one file per resource: its queries and its mutations; use-list-params.ts for list state
  components/        layout, shared states, forms (order-edit-card, order-timeline-card, product-form,
                     variants-table), pager, search-box, chip-input, json-field, unsaved-guard,
                     save-error; ui/ is shadcn/ui
  pages/             one file per screen
```

To add a call: add a typed function to `src/lib/api.ts`, then a query or a mutation in the resource's file in
`src/hooks/`. A mutation puts the API's answer into the cache (`setQueryData`) and invalidates the lists that
show the old row, the summary when a number may have moved, and the audit log. Both order writes answer the
whole order with its timeline, and that answer replaces every cached copy of the order (`cacheOrder` in
`src/hooks/use-orders.ts`), also one opened under another spelling of its id (`/orders/oro-1832`).

## Bundle

Every screen is its own chunk, loaded when it is first opened (`React.lazy` in `src/App.tsx`; the frame shows
"Loading the screen" meanwhile, and "This screen could not be shown" with a reload button if the code of a
screen cannot be fetched). Three groups of libraries have chunks of their own, which change rarely and stay in
the browser's cache between versions of the portal (`vite.config.ts`): `react`, `router` and `data` (TanStack
Query and Zod). The other libraries land where they are used.

| | First version | Now |
| --- | --- | --- |
| Largest chunk | 592 kB (182 kB gzipped), the whole app | 218 kB (67 kB gzipped), `react` |
| First load, all JavaScript | 592 kB (182 kB gzipped), 1 file | 628 kB (197 kB gzipped), 7 files in parallel |
| One more screen | nothing | 1 to 33 kB |

The first load grew a little although the app more than doubled: toasts, dialogs and the router's data
features are new. The build must not warn about a large chunk: split, do not raise the limit.

## What is next

Not in this version, because the API has no admin endpoints for them yet:

- **Creating and deleting** products and variants, product images, options, collections and the handle.
- **Articles**, and creating or deleting a page. Adding a section to a page (the portal does not know which
  section types and props the storefront accepts).
- **Changing a customer**, and the customer's subscriptions, wishlist and payment methods.
- A carrier for the tracking number (the API has no field for it) and refunds.
- Changing or removing a note on an order's timeline, and notes only the staff can see: every timeline
  step is shown to the customer.
- Newsletter subscribers and contact messages, which today are only counted on the dashboard.
- Search or filters in the audit log.

## Known gaps

- **Product thumbnails are placeholders with the current data.** The seed data stores image paths on the
  storefront's domain (`/images/...`). The portal has no setting for that domain, so it cannot show them.
- **Pages and the site settings are edited as JSON**, on purpose: one honest editor instead of a form per
  section type that would lag behind the storefront. It needs someone who can read JSON. The API checks the
  required fields, not what the storefront does with a value.
- **No draft, no preview and no undo for content.** A save is live at once. The audit log says that a page or
  the site settings changed, not what they were before.
- **Two admins editing the same thing**: the last save wins. The API has no version check. Stock is the same:
  it is set to the number typed, even if an order took units in between.
- **The description preview is text only.** It does not show how the shop will format the HTML.
- The customer list is still every customer in one answer, filtered in the browser: the API has no paged
  customer search.
- **A note on the timeline is final.** The form says so, but there is no confirmation step and no undo.
- "Happened at" is typed to the minute. A note for the very minute the order was placed can be refused as
  "before the order was placed": pick the next minute.
- Tests cover the pure code (money, status moves, the timeline's sorting, note checks and time conversion,
  page editing, the API client, the admin-only rule, formatters). There are no component or browser tests in the repository.
