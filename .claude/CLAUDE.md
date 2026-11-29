# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## This project

The admin portal of the Oroskin online shop: a browser app, front end only. Its data comes from the API in
`../oro-skin-api` (NestJS, http://localhost:4000). Read `README.md` first, above all "Rules". The API's
`openapi.generated.json` and its `src/modules/admin` and `src/modules/auth` folders are the contract. Never edit
anything outside this folder.

## Commands

- `npm run dev`: dev server, always on port 5173 (the API's CORS allows only that origin; open it as
  `http://localhost:5173`, not `127.0.0.1`).
- Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. All four must pass.
- One test file: `npx vitest run src/lib/http.test.ts`. One test: `npx vitest run -t "refreshes once"`.
- Add a shadcn/ui component: `npx shadcn@latest add <name>` (Radix base, `nova` style, lucide icons).

## Hard rules

- Call only `/api/auth/*` and `/api/admin/*`. Every other API route needs a service key that must never be in
  a browser. No key or secret in this repository, ever.
- The session is the API's HttpOnly cookies. Never read, store or send a token: no `localStorage`, no
  `sessionStorage`, no `Authorization` header. `authSessionSchema` drops the tokens of the sign-in answer on
  purpose.
- Only the `admin` role may use the portal. Other accounts are signed out with a message.
- Show the API's `message` to the user. Money is minor units, dates are ISO strings: format with
  `src/lib/format.ts`.
- No fake data and no placeholder screens. A screen exists only when the API has an endpoint for it.
- Plain English in the UI, comments and docs. No em dashes.
- A `PATCH` sends only the fields that differ. A page and the site object are sent back whole, as read, changed
  only where the admin edited: never rebuild them from a schema or a form (`src/lib/content.ts`).
- Money typed by the admin goes through `src/lib/money.ts` (digits of the text, no floating point). Never
  `Number(text) * 100`.
- Never put admin-typed HTML into the page (`dangerouslySetInnerHTML`, `innerHTML`). The description preview is
  text read from an inert `DOMParser` document (`htmlToPlainText`).
- No optimistic UI: save, then show the API's answer.
- A time typed by the admin goes through `localInputToIso` in `src/lib/order-events.ts` (the clock time plus
  the zone's offset). Never `new Date(text)` on the value of a `datetime-local` field.
- A new handle or slug is checked with `checkHandle` (`src/lib/handles.ts`) and is final: no screen offers to
  change one. An image is a path or a URL, typed or filled by `ImageInput` (`components/image-input.tsx`,
  which uploads through `POST /admin/uploads` and puts the answered `url` in the field); an emptied image is
  sent as `null`. A form keeps its save button off while an upload runs (`useUploadsRunning`).
- An article's `contentHtml` is stored exactly as sent: compare and send it untrimmed. Every other text is
  trimmed like the API trims it.
- A delete always asks first (`DeleteCard` or `ConfirmDelete`) and shows the API's 409 sentence in the
  question. Where the API can never delete (protected pages, the only variant), show the reason, not a button.
- A new product starts with the collection `all` ticked: the API adds a product to no collection by itself.
- A cancelled order is `status === 'cancelled'` (admin answers carry the real status). Do not branch on the
  `cancelled` flag: it exists for the storefront's answers.
- An order's `paymentStatus` is apart from its `status`. An unpaid order (anything but `none` and `paid`)
  keeps its status and tracking number (the API answers 409): the edit card turns those controls off with
  `orderEditLock` (`src/lib/payment.ts`) and still shows a 409 if one comes back.
- Don't commit or push unless asked.

## Architecture in short

- `src/lib/http.ts` is the only code that calls `fetch`. It sends cookies, turns every failure into an
  `ApiError` (`kind`: `http`, `network` or `shape`; `details` holds every validation message of a 400;
  a 429 gets the wait from `Retry-After`), and on a 401 runs one shared `POST /auth/refresh` and one retry.
  Sign-in and sign-out pass `refreshOn401: false`. `raw: true` answers the JSON as it arrived instead of the
  schema's copy: used for pages and the site object, whose unknown keys and key order must survive a save.
- `src/lib/api.ts` has one typed function per API call and checks each answer with a Zod schema from
  `src/lib/schemas.ts` (loose objects, written by hand from the API's OpenAPI file; a field the API added
  later gets a default, like an order's `events: []` and `cancelled: false`). A new call, read or write,
  goes here first. Paged lists answer `{ items, total, page, pageSize }` (`pagedSchema`).
- `src/hooks/use-<resource>.ts`: the queries and mutations of one resource. A mutation sets the cached row from
  the API's answer and invalidates what else shows it (lists, summary, audit log). Query keys and retry rules
  are in `src/lib/query-client.ts` (no retry on 4xx): lists are `[..., 'list', query]`, rows `[..., 'one', id]`.
  Both order writes (`PATCH`, and `POST .../events` for a timeline note) answer the whole order: `cacheOrder`
  in `use-orders.ts` puts it into every cached copy of that order, whatever spelling of the id it was opened
  with, so the timeline shows the new step without a second read.
  Pages, the site object, one collection and one article are read once per visit (`staleTime: Infinity`,
  `gcTime: 0`), so an editor is never refreshed behind the admin's back.
  A delete mutation calls `removeQueries` for the row and invalidates the lists. Known wart: the product
  screen (default `gcTime`) still reads the deleted product once, a 404 nobody sees, before it leaves. `useSectionTypes` reads every page once, under its own key, only to offer
  section types.
- `src/auth/session.ts` holds the admin-only rule as plain, tested functions (`signInAsAdmin`, `loadAdmin`,
  `sessionEndReason`). `src/auth/auth-provider.tsx` uses them, keeps the signed-in account in the query cache
  (`GET /auth/me`), and listens to the query cache and the mutation cache: a call that ends in 401 or 403
  clears the session and sends the user to `/sign-in` with a reason. `src/auth/require-admin.tsx` guards the
  routes.
- `src/App.tsx` holds the routes: a data router (`createBrowserRouter`, needed for `useBlocker`) with no
  loaders, and every screen behind `React.lazy` (`screen()`), so each is its own chunk. `AppLayout` is the
  sidebar frame and holds the `Suspense` fallback. A new screen: a file in `src/pages/`, a `screen()` line and
  a route in `App.tsx`, a link in `NAV` in `app-layout.tsx`. "New" screens live at `/new-product`,
  `/new-collection`, `/new-article` and `/content/new-page` (never `<list>/new`: `new` can be a handle); the
  `also` field of a `NAV` entry keeps its sidebar link lit there.
- List state (search, status, page) lives in the URL: `useListParams` (changing anything but the page goes
  back to page 1) with `SearchBox` (debounced) and `Pager`. Orders, products, articles and the audit log are searched
  and paged by the API; the customer list is filtered in the browser (`src/lib/orders.ts`).
- Edit forms follow one pattern (`order-edit-card.tsx`, `product-form.tsx`, `variants-table.tsx`,
  `pages/page-editor.tsx`, `pages/site-settings.tsx`): local state started from the API's row; `changes` is
  worked out on every render and holds only what differs; save is off when it is empty or invalid; on success
  a toast (`sonner`) and a `key` bump remounts the form from the answer; on failure `SaveError` shows the
  API's message next to the form. Each screen renders one `UnsavedGuard` with "any form here is dirty" (the
  router keeps a single blocker). After a create or a delete the screen leaves through `useLeave`
  (`hooks/use-leave.ts`) with `<UnsavedGuard when={dirty && !leaving} />`: a plain `navigate` would be
  stopped by the guard, because the form is still dirty when the API answers. A screen with two forms keeps one dirty flag per form and ORs them (the
  order screen: the edit card and the note form of `order-timeline-card.tsx`).
- The order timeline (`order-timeline-card.tsx`) shows `order.events` oldest first (`sortEvents`), like the
  storefront. An event `type` is plain text: a type without a marker in `MARKERS` renders as a plain line.
  The note form is checked by `checkNote` (trimmed texts, limits, time not before the order and not in the
  future) and sends only filled fields; an empty "happened at" is left out so the API stamps now.
- Create forms (`pages/product-new.tsx`, `collection-new.tsx`, `article-new.tsx`, `page-new.tsx`) build
  their body with a pure function (`buildNewProduct`, `buildNewCollection`, `buildNewArticle`, `newPage`)
  that also returns the errors per field. A "needs a value" error shows only after the first try or once
  the field has text; a wrong value shows at once. The collection and article editors work out their
  `PATCH` with `collectionChanges` and `articleChanges`. Fields shared by the new and the edit screen are in
  `components/collection-fields.tsx` and `article-fields.tsx`; `HandleField` and `HtmlField` (textarea plus
  text preview) are shared too.
- Pure rules are in `src/lib` and tested: `handles.ts`, `product-create.ts` (options against variant values,
  SKUs, money, the default `all`), `collections.ts` (the ordered product list), `articles.ts` (bodies, the
  time in both directions), `money.ts` (typed amounts to minor units), `order-status.ts` (the
  allowed moves, a copy of the API's `ORDER_TRANSITIONS`), `payment.ts` (payment labels, the card as text, the
  unpaid-order lock), `order-events.ts` (timeline order, note checks,
  local date-time to ISO with an injected offset so tests do not depend on the machine's zone), `content.ts` (page edits that keep unknown keys,
  JSON parsing), `products.ts`, `audit.ts`, `paging.ts`.
- `src/components/ui/` is generated by the shadcn CLI (run it from this folder). Change the theme through the
  CSS variables in `src/index.css` (warm neutrals, one bronze accent, light theme only), not with one-off
  colours. `ui/sonner.tsx` was edited by hand: the theme is fixed to light and `next-themes` is not installed.
- The libraries `react`, `router` and `data` (TanStack Query, Zod) have chunks of their own in
  `vite.config.ts`. The build must not warn about a large chunk; do not raise the limit. A screen whose code
  cannot be fetched shows `ScreenError` (the routes' `errorElement`).
- Tests sit next to the code as `*.test.ts` and run in Node (no DOM): the API client and the upload call
  (`uploads.test.ts`, `hooks/use-uploads.test.ts`), the admin-only rule, the
  formatters, money, status moves, the payment helpers, the timeline helpers and schema defaults, page editing, handles, the
  product, collection and article bodies, and the list and audit helpers.
