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
  orders: z.int(),
  products: z.int(),
  newsletterSubscribers: z.int(),
  contactMessages: z.int(),
  revenue: z.int(),
  currency: z.string(),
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

/** The statuses the API has today. The field is read as text so a new status does not break the table. */
export const KNOWN_ORDER_STATUSES = ['pending', 'processing', 'in-transit', 'delivered'] as const;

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
});
export type Order = z.infer<typeof orderSchema>;
