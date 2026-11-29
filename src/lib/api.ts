import { z } from 'zod';
import { request } from './http';
import type { ArticleChanges, NewArticleBody } from './articles';
import type { CollectionChanges, NewCollectionBody } from './collections';
import type { JsonObject, PageJson } from './content';
import type { NewProductBody, NewVariantBody } from './product-create';
import type { NoteBody } from './order-events';
import {
  adminArticleSchema,
  adminCollectionSchema,
  adminProductSchema,
  adminSummarySchema,
  adminUserSchema,
  auditEntrySchema,
  authSessionSchema,
  authUserSchema,
  customerAddressSchema,
  customerSchema,
  okSchema,
  orderSchema,
  pageContentSchema,
  pagedSchema,
  pageSummarySchema,
  siteSchema,
  uploadSchema,
  type AdminArticle,
  type AdminCollection,
  type AdminProduct,
  type AdminSummary,
  type AdminUser,
  type AuditEntry,
  type AuthUser,
  type Customer,
  type CustomerAddress,
  type Order,
  type Paged,
  type PageSummary,
  type Upload,
} from './schemas';
import type { UploadFolder } from './uploads';

/** `?page=&pageSize=` of the paged lists. The API's default page size is 25 and its largest is 100. */
export interface PageQuery {
  page?: number;
  pageSize?: number;
}

/** `PATCH /admin/orders/:id`: only the fields that are sent change. At least one is needed. */
export interface OrderChanges {
  status?: string;
  /** `null` removes it */
  trackingNumber?: string | null;
  /** `YYYY-MM-DD`; `null` removes it */
  estimatedDelivery?: string | null;
}

/** `PATCH /admin/products/:handle` */
export interface ProductChanges {
  title?: string;
  subtitle?: string;
  descriptionHtml?: string;
  vendor?: string;
  type?: string;
  tags?: string[];
  badges?: string[];
}

/** `PATCH /admin/products/:handle/variants/:variantId`. Money is minor units. */
export interface VariantChanges {
  price?: number;
  /** `null` = none */
  compareAtPrice?: number | null;
  /** The new number in stock, not a difference */
  inventory?: number;
  available?: boolean;
}

/** A query string from the values that are set. Empty values are left out. */
export function queryString(values: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

const segment = encodeURIComponent;

/**
 * Every call the portal makes, one typed function each. The portal may call only `/auth/*` and
 * `/admin/*`: every other route of the API needs a service key that must never be in a browser.
 *
 * A new call goes here first (`request(path, { method: 'PATCH', body, schema })`), then a query or a
 * mutation in the resource's file in `src/hooks`.
 */
export const api = {
  auth: {
    /** Signs in and answers the account. The tokens of the answer are dropped: the cookies are the session. */
    async signIn(credentials: { email: string; password: string }): Promise<AuthUser> {
      const session = await request('/auth/sign-in', {
        method: 'POST',
        body: credentials,
        schema: authSessionSchema,
        refreshOn401: false,
      });
      return session.user;
    },
    /** Ends the session and clears the cookies. The API always answers 204. */
    signOut(): Promise<void> {
      return request('/auth/sign-out', { method: 'POST', body: {}, refreshOn401: false });
    },
    /** The signed-in account. Fails with a 401 `ApiError` when nobody is signed in. */
    me(signal?: AbortSignal): Promise<AuthUser> {
      return request('/auth/me', { schema: authUserSchema, signal });
    },
  },
  admin: {
    summary(signal?: AbortSignal): Promise<AdminSummary> {
      return request('/admin/summary', { schema: adminSummarySchema, signal });
    },
    /** Every account, newest first */
    users(signal?: AbortSignal): Promise<AdminUser[]> {
      return request('/admin/users', { schema: z.array(adminUserSchema), signal });
    },
    /** Every customer, newest first */
    customers(signal?: AbortSignal): Promise<Customer[]> {
      return request('/admin/customers', { schema: z.array(customerSchema), signal });
    },
    /** One customer. 404 for an id that has no customer. */
    customer(id: number, signal?: AbortSignal): Promise<Customer> {
      return request(`/admin/customers/${id}`, { schema: customerSchema, signal });
    },
    /** Every order of one customer, newest first */
    customerOrders(id: number, signal?: AbortSignal): Promise<Order[]> {
      return request(`/admin/customers/${id}/orders`, { schema: z.array(orderSchema), signal });
    },
    customerAddresses(id: number, signal?: AbortSignal): Promise<CustomerAddress[]> {
      return request(`/admin/customers/${id}/addresses`, {
        schema: z.array(customerAddressSchema),
        signal,
      });
    },

    /** Orders, newest first, one page. `q` looks in the order id, email, names and tracking number. */
    searchOrders(
      query: PageQuery & { status?: string; q?: string },
      signal?: AbortSignal,
    ): Promise<Paged<Order>> {
      return request(`/admin/orders/search${queryString({ ...query })}`, {
        schema: pagedSchema(orderSchema),
        signal,
      });
    },
    /** One order by its public id. 404 for an unknown id. */
    order(id: string, signal?: AbortSignal): Promise<Order> {
      return request(`/admin/orders/${segment(id)}`, { schema: orderSchema, signal });
    },
    /** Answers the order after the change. 409 for a status move that is not allowed. */
    updateOrder(id: string, changes: OrderChanges): Promise<Order> {
      return request(`/admin/orders/${segment(id)}`, {
        method: 'PATCH',
        body: changes,
        schema: orderSchema,
      });
    },
    /**
     * Adds a note to the order's timeline and answers the whole order. 400 for a time before the order
     * was placed or in the future, and for an order that already has 200 events.
     */
    addOrderEvent(id: string, note: NoteBody): Promise<Order> {
      return request(`/admin/orders/${segment(id)}/events`, {
        method: 'POST',
        body: note,
        schema: orderSchema,
      });
    },

    products(query: PageQuery & { q?: string }, signal?: AbortSignal): Promise<Paged<AdminProduct>> {
      return request(`/admin/products${queryString({ ...query })}`, {
        schema: pagedSchema(adminProductSchema),
        signal,
      });
    },
    product(handle: string, signal?: AbortSignal): Promise<AdminProduct> {
      return request(`/admin/products/${segment(handle)}`, { schema: adminProductSchema, signal });
    },
    /** Answers the whole product after the change */
    updateProduct(handle: string, changes: ProductChanges): Promise<AdminProduct> {
      return request(`/admin/products/${segment(handle)}`, {
        method: 'PATCH',
        body: changes,
        schema: adminProductSchema,
      });
    },
    /** Answers the whole product after the change */
    updateVariant(handle: string, variantId: number, changes: VariantChanges): Promise<AdminProduct> {
      return request(`/admin/products/${segment(handle)}/variants/${variantId}`, {
        method: 'PATCH',
        body: changes,
        schema: adminProductSchema,
      });
    },
    /** Makes a product with its variants. 409 for a handle or a SKU that exists. */
    createProduct(body: NewProductBody): Promise<AdminProduct> {
      return request('/admin/products', { method: 'POST', body, schema: adminProductSchema });
    },
    /** 409 while the product is in an order, a cart or a subscription: the message says which. */
    async deleteProduct(handle: string): Promise<void> {
      await request(`/admin/products/${segment(handle)}`, { method: 'DELETE', schema: okSchema });
    },
    /** Answers the whole product. 400 for a product without options; 409 for a SKU or a combination that exists. */
    createVariant(handle: string, body: NewVariantBody): Promise<AdminProduct> {
      return request(`/admin/products/${segment(handle)}/variants`, {
        method: 'POST',
        body,
        schema: adminProductSchema,
      });
    },
    /** Answers the whole product. 409 for the only variant, or one that is in an order or a cart. */
    deleteVariant(handle: string, variantId: number): Promise<AdminProduct> {
      return request(`/admin/products/${segment(handle)}/variants/${variantId}`, {
        method: 'DELETE',
        schema: adminProductSchema,
      });
    },

    /** Every collection, in the storefront's order, each with its product handles */
    collections(signal?: AbortSignal): Promise<AdminCollection[]> {
      return request('/admin/collections', { schema: z.array(adminCollectionSchema), signal });
    },
    collection(handle: string, signal?: AbortSignal): Promise<AdminCollection> {
      return request(`/admin/collections/${segment(handle)}`, { schema: adminCollectionSchema, signal });
    },
    /** 409 for a handle that exists; 400 for a product handle that is no product */
    createCollection(body: NewCollectionBody): Promise<AdminCollection> {
      return request('/admin/collections', { method: 'POST', body, schema: adminCollectionSchema });
    },
    /** `productHandles` is the whole list in its new order */
    updateCollection(handle: string, changes: CollectionChanges): Promise<AdminCollection> {
      return request(`/admin/collections/${segment(handle)}`, {
        method: 'PATCH',
        body: changes,
        schema: adminCollectionSchema,
      });
    },
    /** 409 for `all`, and while the site settings or a page point at it: the message names the places. */
    async deleteCollection(handle: string): Promise<void> {
      await request(`/admin/collections/${segment(handle)}`, { method: 'DELETE', schema: okSchema });
    },

    /** Articles, newest first, one page. `q` looks in the title, handle, author, excerpt and whole tags. */
    articles(query: PageQuery & { q?: string }, signal?: AbortSignal): Promise<Paged<AdminArticle>> {
      return request(`/admin/articles${queryString({ ...query })}`, {
        schema: pagedSchema(adminArticleSchema),
        signal,
      });
    },
    article(handle: string, signal?: AbortSignal): Promise<AdminArticle> {
      return request(`/admin/articles/${segment(handle)}`, { schema: adminArticleSchema, signal });
    },
    createArticle(body: NewArticleBody): Promise<AdminArticle> {
      return request('/admin/articles', { method: 'POST', body, schema: adminArticleSchema });
    },
    updateArticle(handle: string, changes: ArticleChanges): Promise<AdminArticle> {
      return request(`/admin/articles/${segment(handle)}`, {
        method: 'PATCH',
        body: changes,
        schema: adminArticleSchema,
      });
    },
    async deleteArticle(handle: string): Promise<void> {
      await request(`/admin/articles/${segment(handle)}`, { method: 'DELETE', schema: okSchema });
    },

    pages(signal?: AbortSignal): Promise<PageSummary[]> {
      return request('/admin/pages', { schema: z.array(pageSummarySchema), signal });
    },
    /** The stored page, as it arrived: unknown keys and the key order are kept (`raw`). */
    page(slug: string, signal?: AbortSignal): Promise<PageJson> {
      return request(`/admin/pages/${segment(slug)}`, {
        schema: pageContentSchema,
        raw: true,
        signal,
      }) as Promise<PageJson>;
    },
    /** Replaces the whole page. Send the object that was read, changed only where it was edited. */
    replacePage(slug: string, page: PageJson): Promise<PageJson> {
      return request(`/admin/pages/${segment(slug)}`, {
        method: 'PUT',
        body: page,
        schema: pageContentSchema,
        raw: true,
      }) as Promise<PageJson>;
    },
    /** Makes a page from the whole body; its `slug` is the new page's slug. 409 when that page exists. */
    createPage(page: PageJson): Promise<PageJson> {
      return request('/admin/pages', {
        method: 'POST',
        body: page,
        schema: pageContentSchema,
        raw: true,
      }) as Promise<PageJson>;
    },
    /** 409 for a page the storefront's fixed routes need */
    async deletePage(slug: string): Promise<void> {
      await request(`/admin/pages/${segment(slug)}`, { method: 'DELETE', schema: okSchema });
    },
    /** The stored site settings, as they arrived (`raw`) */
    site(signal?: AbortSignal): Promise<JsonObject> {
      return request('/admin/site', { schema: siteSchema, raw: true, signal });
    },
    /** Replaces the whole site object: this changes the live shop */
    replaceSite(site: JsonObject): Promise<JsonObject> {
      return request('/admin/site', { method: 'PUT', body: site, schema: siteSchema, raw: true });
    },

    /**
     * Stores one image and answers its address. 400 for an empty file or a wrong folder, 413 for a file
     * over the API's size limit, 415 for a file that is not a JPEG, PNG, WebP, AVIF or GIF (told from its
     * bytes), 502 when the store failed. Nothing in the shop changes until the address is saved somewhere.
     */
    upload(file: Blob, fileName: string, folder: UploadFolder): Promise<Upload> {
      const body = new FormData();
      body.append('folder', folder);
      body.append('file', file, fileName);
      return request('/admin/uploads', { method: 'POST', body, schema: uploadSchema });
    },

    /** Every change made through the admin API, newest first */
    auditLog(query: PageQuery, signal?: AbortSignal): Promise<Paged<AuditEntry>> {
      return request(`/admin/audit-log${queryString({ ...query })}`, {
        schema: pagedSchema(auditEntrySchema),
        signal,
      });
    },
  },
};
