import { z } from 'zod';

/**
 * The shapes of the API answers this portal reads, written by hand from the API's Zod schemas and its
 * `openapi.generated.json`. Objects are loose: a field the API adds later does not break the portal.
 * Money is an integer in minor units; dates are ISO strings.
 */

export const roleSchema = z.enum(['customer', 'admin']);
export type Role = z.infer<typeof roleSchema>;

export const authUserSchema = z.looseObject({
  id: z.int(),
  email: z.string(),
  role: roleSchema,
  customerId: z.int().nullable(),
});
export type AuthUser = z.infer<typeof authUserSchema>;

/**
 * Sign-in and refresh also answer tokens. This schema keeps only `user` and drops the rest on purpose:
 * the session lives in the HttpOnly cookies, and no token may stay in JavaScript.
 */
export const authSessionSchema = z.object({ user: authUserSchema });

export const adminSummarySchema = z.looseObject({
  customers: z.int(),
  /** Every order but the unpaid ones (`paymentStatus` awaiting, expired or refunded) */
  orders: z.int(),
  products: z.int(),
  newsletterSubscribers: z.int(),
  contactMessages: z.int(),
  /** Orders in the site's currency only; cancelled and unpaid orders are left out */
  revenue: z.int(),
  currency: z.string(),
  /** One line per currency that has orders, the site's first. Amounts in different currencies are never added. */
  revenueByCurrency: z
    .array(z.looseObject({ currency: z.string(), revenue: z.int(), orders: z.int() }))
    .default([]),
});
export type AdminSummary = z.infer<typeof adminSummarySchema>;

export const adminUserSchema = z.looseObject({
  id: z.int(),
  email: z.string(),
  role: roleSchema,
  customerId: z.int().nullable(),
  name: z.string(),
  createdAt: z.string(),
  activeSessions: z.int(),
});
export type AdminUser = z.infer<typeof adminUserSchema>;

export const customerSchema = z.looseObject({
  id: z.int(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  phone: z.string(),
  birthday: z.string().nullable(),
  memberSince: z.int(),
  rewards: z.looseObject({
    tier: z.string(),
    points: z.int(),
    nextTier: z.string().nullable(),
    pointsToNext: z.int().nullable(),
  }),
});
export type Customer = z.infer<typeof customerSchema>;

export const orderLineSchema = z.looseObject({
  key: z.string(),
  variantId: z.int(),
  productHandle: z.string(),
  title: z.string(),
  variantTitle: z.string().nullable(),
  image: z.string().nullable(),
  quantity: z.int(),
  price: z.int(),
  compareAtPrice: z.int().nullable(),
  lineTotal: z.int(),
});
export type OrderLine = z.infer<typeof orderLineSchema>;

/**
 * The API documents `percent` and `amount` as always present, but orders made before those fields
 * existed answer `{ code, applicable }` only. Both are optional here so such an order still shows.
 */
export const discountCodeSchema = z.looseObject({
  code: z.string(),
  applicable: z.boolean(),
  percent: z.int().nullish(),
  amount: z.int().optional(),
});

/** The checkout form's customer block. Other keys are kept by the API when their values are strings. */
export const orderCustomerSchema = z.looseObject({
  email: z.string(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  phone: z.string().optional(),
});

export const shippingAddressSchema = z.looseObject({
  firstName: z.string(),
  lastName: z.string(),
  address1: z.string(),
  address2: z.string().optional(),
  city: z.string(),
  province: z.string().optional(),
  zip: z.string(),
  country: z.string(),
  phone: z.string().optional(),
});

/**
 * One step of an order's timeline. `type` is read as text: the API may add types, and one this portal
 * does not know is shown as a plain line. Known today: `placed`, `processing`, `in-transit`, `delivered`,
 * `cancelled`, `tracking` (its `detail` is the tracking number) and `note` (written by an admin).
 */
export const orderEventSchema = z.looseObject({
  id: z.int(),
  type: z.string(),
  title: z.string(),
  detail: z.string().nullable(),
  location: z.string().nullable(),
  happenedAt: z.string(),
});
export type OrderEvent = z.infer<typeof orderEventSchema>;

/**
 * The order's status is read as text so a status the API adds later does not break the table. The ones
 * known today, and the moves between them, are in `order-status.ts`.
 */
export const orderSchema = z.looseObject({
  id: z.string(),
  cartId: z.string(),
  status: z.string(),
  createdAt: z.string(),
  customer: orderCustomerSchema,
  shippingAddress: shippingAddressSchema,
  lines: z.array(orderLineSchema),
  itemCount: z.int(),
  subtotal: z.int(),
  discountCodes: z.array(discountCodeSchema),
  note: z.string(),
  currency: z.string(),
  customerId: z.int().nullable(),
  attributes: z.record(z.string(), z.string()),
  discount: z.int(),
  giftWrap: z.int(),
  shipping: z.int(),
  tax: z.int(),
  total: z.int(),
  trackingNumber: z.string().nullable(),
  estimatedDelivery: z.string().nullable(),
  deliveredAt: z.string().nullable(),
  /**
   * True for a cancelled order. The admin answers also say `status: 'cancelled'`, which is what the
   * portal reads. An API from before the timeline sends neither this nor `events`.
   */
  cancelled: z.boolean().default(false),
  /** The timeline, oldest first */
  events: z.array(orderEventSchema).default([]),
  /**
   * Where the order stands with its payment, apart from `status` (the fulfilment). Read as text, like
   * `status`; the values known today and what they allow are in `payment.ts`. An API from before payments
   * sends none of these three fields: such an order took no payment.
   */
  paymentStatus: z.string().default('none'),
  /** The card that paid. Null until the order is paid, or when it was not paid by card. */
  card: z
    .looseObject({ brand: z.string().nullable(), last4: z.string().nullable() })
    .nullable()
    .default(null),
  /** When the payment came in, ISO. Null when not paid. */
  paidAt: z.string().nullable().default(null),
});
export type Order = z.infer<typeof orderSchema>;

/** A paged list of the admin API: one page of rows and how many rows match in all. `page` starts at 1. */
export const pagedSchema = <T extends z.ZodType>(item: T) =>
  z.looseObject({ items: z.array(item), total: z.int(), page: z.int(), pageSize: z.int() });
export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export const customerAddressSchema = z.looseObject({
  id: z.int(),
  label: z.string(),
  isDefault: z.boolean(),
  name: z.string(),
  line1: z.string(),
  line2: z.string().optional(),
  city: z.string(),
  region: z.string(),
  postalCode: z.string(),
  country: z.string(),
});
export type CustomerAddress = z.infer<typeof customerAddressSchema>;

export const variantSchema = z.looseObject({
  id: z.int(),
  sku: z.string(),
  title: z.string(),
  options: z.array(z.string()),
  price: z.int(),
  compareAtPrice: z.int().nullable(),
  available: z.boolean(),
  inventory: z.int(),
  image: z.string().nullable(),
});
export type Variant = z.infer<typeof variantSchema>;

export const adminProductSchema = z.looseObject({
  id: z.int(),
  handle: z.string(),
  title: z.string(),
  subtitle: z.string(),
  vendor: z.string(),
  type: z.string(),
  tags: z.array(z.string()),
  badges: z.array(z.string()),
  descriptionHtml: z.string(),
  rating: z.looseObject({ value: z.number(), count: z.int() }),
  price: z.int(),
  compareAtPrice: z.int().nullable(),
  available: z.boolean(),
  options: z.array(z.looseObject({ name: z.string(), values: z.array(z.string()) })),
  variants: z.array(variantSchema),
  images: z.array(z.looseObject({ src: z.string(), alt: z.string() })),
  collections: z.array(z.string()),
  updatedAt: z.string(),
});
export type AdminProduct = z.infer<typeof adminProductSchema>;

export const pageSummarySchema = z.looseObject({
  slug: z.string(),
  title: z.string(),
  updatedAt: z.string(),
});
export type PageSummary = z.infer<typeof pageSummarySchema>;

/**
 * A page and the site settings are checked only as far as the portal reads them, and the calls hand
 * back the JSON as it arrived (`raw` in `http.ts`), not Zod's copy: the object is sent back whole on
 * save, and a key the portal does not know must survive that, in its place.
 */
export const pageContentSchema = z.looseObject({
  slug: z.string(),
  title: z.string(),
  seo: z.record(z.string(), z.unknown()).optional(),
  sections: z.array(
    z.looseObject({ id: z.string(), type: z.string(), props: z.record(z.string(), z.unknown()) }),
  ),
});
export const siteSchema = z.record(z.string(), z.unknown());

export const auditEntrySchema = z.looseObject({
  id: z.int(),
  createdAt: z.string(),
  userId: z.int(),
  userEmail: z.string(),
  action: z.string(),
  targetType: z.string(),
  targetId: z.string(),
  changes: z.record(z.string(), z.looseObject({ from: z.unknown(), to: z.unknown() })),
  requestId: z.string().nullable(),
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;

/** The storefront's `Collection` plus its place in the list and its last save */
export const adminCollectionSchema = z.looseObject({
  id: z.int(),
  handle: z.string(),
  title: z.string(),
  description: z.string(),
  image: z.string().nullable(),
  /** Every product of the collection, in the collection's own order */
  productHandles: z.array(z.string()),
  /** Lowest first; equal numbers are ordered by id */
  position: z.int(),
  updatedAt: z.string(),
});
export type AdminCollection = z.infer<typeof adminCollectionSchema>;

/** The storefront's `Article` plus its last save. `contentHtml` is the admin's HTML, stored as sent. */
export const adminArticleSchema = z.looseObject({
  id: z.int(),
  handle: z.string(),
  title: z.string(),
  author: z.string(),
  tags: z.array(z.string()),
  publishedAt: z.string(),
  image: z.string().nullable(),
  imageAlt: z.string(),
  excerpt: z.string(),
  contentHtml: z.string(),
  readingMinutes: z.int(),
  updatedAt: z.string(),
});
export type AdminArticle = z.infer<typeof adminArticleSchema>;

/** The answer of a delete: `{ ok: true }` */
export const okSchema = z.looseObject({ ok: z.boolean() });

/** `POST /admin/uploads`: the stored image. `url` is the value for an image field. */
export const uploadSchema = z.looseObject({
  url: z.string(),
  /** Where the file is in the store, for `DELETE /admin/uploads?path=` */
  path: z.string(),
  /** Told by the API from the bytes of the file */
  contentType: z.string(),
  /** Bytes */
  size: z.int(),
  /** Pixels; left out when the file does not say */
  width: z.int().optional(),
  height: z.int().optional(),
});
export type Upload = z.infer<typeof uploadSchema>;
