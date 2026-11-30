# Oroskin Admin

The admin portal of the Oroskin online shop: a browser app (front end only) for the people who run the shop.
It reads its data from the Oroskin API in `../oro-skin-api` and has no data of its own.

This is the third version. It reads orders, customers, products, collections, articles, pages, the site
settings, the accounts and the audit log. It changes orders (status, tracking, delivery day, notes on the
timeline), and it creates, changes and deletes products and their variants, collections (with the order of
their products), articles and pages, and changes the site settings. Every change goes through the API's admin
endpoints and is written to the API's audit log.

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

CI (`.github/workflows/ci.yml`) runs lint, the type check, the unit tests and the build on every pull request
and every push to `main`, on the Node version in `.nvmrc`. All four must pass before a merge.

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:4000/api` | The base URL of the API. Not a secret: it is part of the bundle. |

There is no other configuration, and there must never be a key or a secret here: everything in a front end is
public.

## Deploy (GitHub Actions to Vercel)

| Trigger | Workflow | Result |
| --- | --- | --- |
| Pull request | `ci.yml` | lint, types, tests, build |
| Push to `main` | `ci.yml`, then `deploy.yml` when it is green | a Vercel **Preview** build of main (GitHub environment `development`) |
| Push tag `v1.2.3` | `deploy.yml` | checks the commit is on main and deployed to development, runs CI again, then Vercel **Production** |

`vercel.json` turns Vercel's own Git deploys off for `main` and production (they only come from Actions) and
sends every path to `index.html`, so a reload on `/orders/123` opens the app instead of a 404.

One-time setup:

1. **Vercel project.** `npx vercel link` in this folder, in the same Vercel team as the storefront.
   `.vercel/project.json` (git-ignored) then holds `orgId` and `projectId`.
2. **GitHub environments** `development` and `production`: secret `VERCEL_TOKEN` (a token of that team),
   variables `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` and `API_ORIGIN` (the API's address without `/api`, for
   example `https://oro-skin-api-dev.up.railway.app`), and optionally `APP_DOMAIN_ALIAS` on
   `development` only (a fixed domain for the newest main build).
3. **App variables**, in the same GitHub environments: `VITE_API_URL=/api` and the `VITE_SENTRY_*` values.
   Every deploy copies them into the Vercel project's Preview / Production environment
   (`scripts/vercel-env-sync.mjs`), where `vercel pull` loads them into the build. Change them on GitHub.
4. **On the API**, set `ADMIN_ORIGIN` to the portal's address, per environment: the API refuses a signed-in
   write from any other origin.

**Why `/api` on the portal's own domain.** The API's session cookies are `SameSite=Lax`, so a browser would not
send them from `*.vercel.app` to `*.up.railway.app`, and sign-in would fail. With `API_ORIGIN` set, the deploy
adds a rewrite to `vercel.json` that passes `/api/*` on to the API: the browser only ever talks to the portal's
domain, the cookies belong to it, and no CORS is involved. Locally nothing changes (`VITE_API_URL` is the
API's full address).

Release: `git tag v1.0.0 && git push origin v1.0.0` from an up-to-date `main`, after its main deploy finished.

## Screens

- **Sign in.** Email and password. Errors from the API are shown in the form.
- **Dashboard.** The numbers of `GET /admin/summary` and the eight latest orders. "Revenue" counts the orders
  in the site's currency only. "Orders" and "Revenue" leave out unpaid orders (payment awaiting, expired or
  refunded); the API counts them that way. When the shop has orders in more than one currency, a table shows the revenue
  and the number of orders per currency: amounts in different currencies are never added together.
- **Orders.** Every order, 25 per page, newest first (`GET /admin/orders/search`). The API does the search
  (order id, email, names, tracking number), the status filter and the paging; all three are in the address
  bar. There is no column sorting any more: the API answers newest first only. A "Payment" column shows each
  order's `paymentStatus` (the same table is on the dashboard and a customer's page). There is no payment
  filter: the API has none, and the list is paged by the API, so the browser never holds every order.
  - One order (`GET /admin/orders/:id`): items, charges, discount codes, payment, customer, shipping address,
    delivery, note and extra fields, and a form to change it (`PATCH /admin/orders/:id`).
  - **Payment.** `paymentStatus` is apart from the status (the fulfilment). "No payment" (`none`: the demo
    checkout and the seeded orders, shown as plain text, not a badge), "Awaiting payment" (placed, card not
    charged yet, stock held; it expires by itself), "Paid", "Expired" (never paid; the order was cancelled and
    its stock went back) and "Refunded" (paid after it had expired, refunded at once). The payment card also
    shows the card ("Visa •••• 4242") and when it was paid. An unpaid order also has its payment badge next to
    the status badge in the header.
  - **Status.** The menu offers only the moves the API allows: pending to processing, in transit, delivered
    or cancelled; processing to in transit, delivered or cancelled; in transit to delivered. Delivered and
    cancelled are final. Cancelling asks for confirmation and says that the stock goes back on sale.
  - **Tracking number** (up to 64 characters, empty for none) and **expected delivery** (a day, empty for
    none) can change in any status.
  - **Unpaid orders** (payment awaiting, expired or refunded, or a payment status this portal does not know)
    keep their status and tracking number: the API answers 409. The status menu and the tracking field are
    off, and the card says why (`orderEditLock` in `src/lib/payment.ts`). The expected delivery day can still
    change. If the API refuses anyway, its 409 sentence shows next to the form.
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
  - **New product** (`POST /admin/products`): the handle (checked while it is typed), title, subtitle,
    vendor, type, tags, badges and description; up to 3 option names; the variants, each with its SKU, one
    value per option, price, compare-at price, stock, the on-sale switch and an image; the images as a list
    of paths or URLs, each of which can be filled by an upload; and the collections as tick boxes. See "A new product".
  - One product: a form for the title, subtitle, vendor, type, tags and badges (chips: Enter or a comma adds
    one) and the description (`PATCH /admin/products/:handle`).
  - The description is HTML and the shop shows it exactly as written. The portal shows a **text preview**
    only: the HTML is parsed in a separate, inert document and only its words are read back. Typed HTML is
    never put into the page.
  - **Variants**: each row is its own small form for the price, the compare-at price (empty for none), the
    stock (the new number, not a difference) and the on-sale switch
    (`PATCH /admin/products/:handle/variants/:variantId`). Prices are typed as amounts ("12.50") and sent
    in minor units (1250): see "Money typed by the admin".
  - **Add a variant** (`POST .../variants`): the SKU, one value per option of the product (the values in
    use are offered), the amounts, the stock and an image (typed or uploaded; it cannot be changed later). A product without options has one variant only: the card
    says so and shows no form. The same values as a variant that is there are refused before the request.
  - **Delete a variant** (`DELETE .../variants/:variantId`), with a question first. The only variant of a
    product has no delete button, and a line says why.
  - **Delete product** (`DELETE /admin/products/:handle`), with a question first. The API refuses (409)
    while the product is in an order, a cart or a subscription: its sentence, which says which, shows in the
    question and the product stays.
- **Collections.** Every collection in the shop's order (`GET /admin/collections`): title, handle, number of
  products and position.
  - One collection (`GET` and `PATCH /admin/collections/:handle`): title, description, image (a path or a
    URL, empty for none), position, and the products in the collection's own order. A product is added by
    searching the catalogue (the same search as the product list), removed, or moved up and down. Nothing is
    sent until "Save collection": the whole ordered list then replaces the stored one in one request.
  - **New collection** (`POST /admin/collections`): the handle, the same fields, and the products.
  - **Delete collection**, with a question first. The API refuses (409) for `all`, and while the site
    settings or a page still link to the collection: its sentence names the places and shows in the question.
- **Pages** (Content). The list of pages, and an editor for one page (`GET` and `PUT /admin/pages/:slug`):
  the title, the SEO fields when the page has them, and the sections in order. A section can move up or
  down, be removed (with confirmation), and have its content edited as JSON. A parse error shows under the
  editor and saving is off while any open editor is invalid.
  - **Add a section**: the type is free text, and the field offers the types the pages of the shop use
    today. The list of pages carries no sections, so the portal reads every page once for this (one request
    per page, when the field is first used, kept for five minutes). The new section goes to the end with an
    id no section of the page has (`rich-text-1`, `rich-text-2`) and `{}` as content, with its editor open.
    Nothing is sent until the page is saved. The portal cannot know whether the storefront draws a type.
  - **New page** (`POST /admin/pages`): the title, the slug (checked while it is typed; a slug that exists
    is refused at once) and what it starts with: no sections, or a copy of a page chosen from a menu. A copy
    is the chosen page as stored, every key in its place, with only the slug and the title replaced. A slug
    that starts with `account-` is refused by the portal: the API would make the page but never delete it.
  - **Delete page** (`DELETE /admin/pages/:slug`), with a question first. The pages the storefront's fixed
    routes need (`home`, `product`, `collection`, `collections`, `cart`, `search`, `blog`, `article` and
    every `account-...` page) show why they cannot be deleted instead of a button.
- **Articles** (Content). The blog, 25 per page, newest first, searched by the API (`GET /admin/articles`:
  title, handle, author, excerpt, or a whole tag).
  - One article (`GET` and `PATCH /admin/articles/:handle`): title, author, tags (chips), published date
    and time, image and its description, excerpt, content and reading minutes. Only the fields that differ
    are sent.
  - The content is HTML, stored exactly as typed (it is not trimmed) and shown by the shop as it is. Like
    the product description, the portal shows a text preview only.
  - **New article** (`POST /admin/articles`): the handle and the same fields. An empty published time is
    "now" and empty reading minutes are worked out by the API (not again on a later save). There is no
    draft: an article is on the blog as soon as it exists.
  - **Delete article**, with a question first. The API checks nothing here.
- **Site settings** (Content). The whole site object as JSON (`GET` and `PUT /admin/site`), with a warning and
  a confirmation: saving changes the live shop at once (announcement bar, menus, footer, currency, delivery
  charge and tax). The API checks the required fields and its refusal is shown.
- **Audit log.** Every change made through the admin API, 25 per page, newest first: when, who, the action,
  the target (a link to its screen) and each changed field as "before → after". The API writes long texts
  and whole objects as "changed" only. A note added to a timeline is "Timeline note added" (`order.event`),
  linked to its order. Creates and deletes of products, variants, collections, articles and pages have their
  own labels. A deleted product, collection, article or page is named without a link (its screen is gone);
  a deleted variant links to its product.
- **Users.** Every sign-in account: email, name, role, active sessions, created.

The sidebar starts open on a desktop and closed on a tablet (below 1024px); the menu button in the top bar
opens it. Below 768px it opens as a sheet.

On every screen:

- **Loading, empty and error states.** The error state shows the API's message and the request id. An id that
  has no order, customer, product, collection, article or page shows "not found" with a way back.
- **List state is in the address bar** (search, status, page), so the back button, a reload and a shared link
  keep it. A search is sent after a short pause, not on every letter, and goes back to page 1.
- **Unsaved changes are guarded.** Leaving a screen with changes that are not saved asks first, and closing or
  reloading the tab shows the browser's own question.
- **A create or a delete leaves the screen on purpose**: to the new thing, or back to the list. The
  unsaved-changes question is not asked for that move (`useLeave`).
- **A delete asks first**, and the question stays open until the API has answered. A refusal shows the
  API's sentence and the request id inside the question.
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
   default (an order's `events` is `[]`, `cancelled` is false, `paymentStatus` is `none`, `card` and `paidAt`
   are null), so an older API still works.
8. **Writes send only what changed.** A `PATCH` body holds the fields that differ and nothing else (the API
   refuses an empty body and unknown fields). The save button is off while nothing differs. A create sends
   the required fields and the optional ones that are filled: the API has a default for the rest.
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
12. **Handles and slugs are final.** A new one is lowercase letters, digits and dashes, starting with a
    letter or a digit (`src/lib/handles.ts`, a copy of the API's rule; at most 100 characters for a page,
    150 for a product or a collection, 200 for an article). No route changes one afterwards.
13. **An image is an address.** A path on the storefront's domain (`/images/x.webp`) or a full URL, typed or
    filled by an upload (see "Image uploads"). An emptied image is sent as `null`.

## Image uploads

Every image field (a new product's images, the image of a new variant, a collection's and an article's
image) has an **Upload** button next to the text field (`components/image-input.tsx`):

- The file goes to `POST /admin/uploads` as `multipart/form-data` with the field's `folder` (`products`,
  `collections` or `articles`). The answered `url` is put into the text field, which can still be edited
  by hand. Nothing in the shop changes until the form is saved.
- The picker offers JPEG, PNG, WebP, AVIF and GIF. The API decides from the bytes of the file and refuses
  everything else (SVG too) with a 415. The size limit is the API's (`UPLOAD_MAX_BYTES`, 5 MiB by default),
  so the portal does not repeat it.
- A refusal shows a sentence under the field (`uploadRefusal` in `src/lib/uploads.ts`): 413 too large,
  415 not an accepted image, 400 the API's reason, 502 the store failed; anything else the API's message.
- A small preview shows an absolute `http(s)` address (a path belongs to the storefront's domain, which
  the portal does not know). After an upload a line names the file and its size in pixels.
- While a file is being sent the field is read-only, the button shows "Uploading", and the form's save
  button is off (`useUploadsRunning`): a form saved then would go without the image. On the new-product
  screen the remove buttons are off too, because the rows are numbered by place.
- A file that was uploaded and then not used (the field was cleared or the form left unsaved) stays in the
  store. The API can delete it (`DELETE /admin/uploads?path=`), but the portal does not call it.
- The page editor edits sections as JSON, so its image `src` fields have no upload button: the address is
  typed into the JSON.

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

## A new product

`src/lib/product-create.ts` turns the form into the body of `POST /admin/products` and holds the API's rules,
so a mistake shows next to its field before anything is sent:

- Up to 3 option names, each named once. Every variant gives one value per option, in the order of the
  options; the shop collects the values of an option from the variants.
- A product without options has exactly one variant (the API titles it "Default").
- No two variants with the same values, and no two with the same SKU. Inside one request the API answers
  these with a 400; a SKU that another product already has is a 409, shown next to the form.
- Prices and compare-at prices are typed amounts and go through `parseMoney`. An empty compare-at price is
  left out. Stock starts at 0 and "on sale" is on.
- **Collections: `all` is ticked when the form opens.** The main shop page is the collection `all`, and the
  API puts a new product into no collection by itself. Without it the product is reached only by its own
  link, the search and the recommendations. The form says so, and says it again when `all` is unticked.
- Empty optional parts (subtitle, description, tags, badges, options, images, collections) are left out.

The same file builds the body of "Add a variant". The option names and the images cannot be changed after
the product is made: the API has no route for that.

## Time typed by the admin

"Happened at" on an order and "Published" on an article are a date and time in the admin's own time zone (a
`datetime-local` field). The API wants ISO 8601 with `Z` or an offset, so `localInputToIso` in
`src/lib/order-events.ts` sends the same clock time with the zone's offset behind it. The text is never
passed through `new Date(text)`. An article's stored time is shown in the field through `isoToLocalInput`
(`src/lib/articles.ts`) and sent back only when the field was changed, so a stored moment with seconds is
never changed just by opening the screen.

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
    payment.ts       payment labels, the card as text, which unpaid orders keep their status and tracking
    content.ts       editing a page or the site object without losing unknown keys; JSON parsing; a new
                     section and its id, a new page (empty or a copy), the pages that cannot be deleted
    handles.ts       the rule for a new handle or slug, and a handle suggested from a title
    products.ts      price range, stock, thumbnail, labels, the HTML text preview
    product-create.ts  a new product and a new variant: the form, its checks, the body for the API
    collections.ts   the ordered product list of a collection; what a create and a save send
    articles.ts      the article form; what a create and a save send; ISO time to the local field
    audit.ts         audit values as text, the screen an entry links to
    paging.ts        page numbers
    orders.ts        names and status labels; the customer list filter
    query-client.ts  TanStack Query defaults and query keys
  auth/              who is signed in, the admin-only rule (session.ts) and the route guard
  hooks/             one file per resource: its queries and its mutations; use-list-params.ts for list
                     state; use-leave.ts to leave a screen after a create or a delete
  components/        layout, shared states, forms (order-edit-card, order-timeline-card, product-form,
                     variants-table, collection-fields, article-fields), handle-field, html-field,
                     delete-card (the delete block and its question), pager, search-box, chip-input,
                     json-field, unsaved-guard, save-error; ui/ is shadcn/ui
  pages/             one file per screen
```

To add a call: add a typed function to `src/lib/api.ts`, then a query or a mutation in the resource's file in
`src/hooks/`. A mutation puts the API's answer into the cache (`setQueryData`) and invalidates the lists that
show the old row, the summary when a number may have moved, and the audit log. Both order writes answer the
whole order with its timeline, and that answer replaces every cached copy of the order (`cacheOrder` in
`src/hooks/use-orders.ts`), also one opened under another spelling of its id (`/orders/oro-1832`).
A delete drops the cached row (`removeQueries`) and then refreshes the lists. The product screen still asks
for the deleted product once before it leaves (a 404 that is not shown); the other screens do not.

The "new" screens are at `/new-product`, `/new-collection`, `/new-article` and `/content/new-page`, not under
their lists: `new` is a handle a product, a collection, an article or a page may have.

## Bundle

Every screen is its own chunk, loaded when it is first opened (`React.lazy` in `src/App.tsx`; the frame shows
"Loading the screen" meanwhile, and "This screen could not be shown" with a reload button if the code of a
screen cannot be fetched). Three groups of libraries have chunks of their own, which change rarely and stay in
the browser's cache between versions of the portal (`vite.config.ts`): `react`, `router` and `data` (TanStack
Query and Zod). The other libraries land where they are used.

| | First version | Now |
| --- | --- | --- |
| Largest chunk | 592 kB (182 kB gzipped), the whole app | 218 kB (67 kB gzipped), `react` |
| First load, all JavaScript | 592 kB (182 kB gzipped), 1 file | 634 kB (199 kB gzipped), 7 files in parallel |
| One more screen | nothing | 1 to 33 kB |

The first load grew a little although the app more than doubled: toasts, dialogs and the router's data
features are new. The build must not warn about a large chunk: split, do not raise the limit.

## What is next

Not in this version, because the API has no admin endpoints for them yet:

- **An "archived" flag on a product.** A product that is in an order, a cart or a subscription cannot be
  deleted, and nothing hides it: the only way to stop selling it is to turn every variant off.
- **Changing a product after it is made**: its images, its option names, the order of its variants, a
  variant's SKU, title, option values and image, and its place in the catalogue. A variant's image can be
  set only when the variant is made.
- **A draft state** for articles and pages, and a preview: both are live as soon as they exist.
- **Renaming a handle or a slug**, with a redirect from the old address.
- **Choosing a product's collections on its own screen**: membership is changed on each collection's screen.
- **Knowing what links to a thing before deleting it.** The API checks the site settings and the pages for a
  collection only. Menu links to a deleted page, links to a deleted article and links inside article HTML
  are not looked for.
- **A list of section types with their fields** from the storefront. The portal offers the types that are
  in use and cannot say whether a typed one is drawn, or which keys its content needs.
- **Product titles in a collection's list.** The API answers handles only, so a row shows the handle (and
  the title once the product was found through the search on that screen).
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
- **A delete cannot be undone**, and there is no bin. The question before it is the only safeguard.
- **The check "this handle exists already" is only as fresh as the list on screen** for pages and
  collections, and is not made for products and articles: the API's 409 is what counts and is shown.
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
  page editing, new sections and pages, handles, the new-product and new-variant bodies, the collection's
  product order, the article bodies, audit labels, the API client, the admin-only rule, formatters). There are no component or browser tests in the repository.
