import { describe, expect, it } from 'vitest';
import { queryString } from './api';
import { auditActionLabel, auditTargetLabel, auditTargetPath, auditValue } from './audit';
import { pageCount, readPage } from './paging';
import { cleanLabels, priceRange, thumbnailUrl, totalStock } from './products';
import type { AdminProduct, Variant } from './schemas';

const variant = (over: Partial<Variant>): Variant => ({
  id: 1,
  sku: 'SKU',
  title: 'Default',
  options: [],
  price: 1000,
  compareAtPrice: null,
  available: true,
  inventory: 5,
  image: null,
  ...over,
});
const product = (over: Partial<AdminProduct>): AdminProduct => ({
  id: 1,
  handle: 'p',
  title: 'P',
  subtitle: '',
  vendor: 'Oroskin',
  type: 'Makeup',
  tags: [],
  badges: [],
  descriptionHtml: '',
  rating: { value: 0, count: 0 },
  price: 1000,
  compareAtPrice: null,
  available: true,
  options: [],
  variants: [variant({})],
  images: [],
  collections: [],
  updatedAt: '2026-11-28T00:00:00.000Z',
  ...over,
});

describe('paging', () => {
  it('reads the page of the address bar', () => {
    expect(readPage('3')).toBe(3);
    expect(readPage(null)).toBe(1);
    for (const bad of ['', '0', '-2', '1.5', 'abc', '99999999999']) expect(readPage(bad), bad).toBe(1);
  });

  it('counts pages', () => {
    expect(pageCount(0, 25)).toBe(1);
    expect(pageCount(25, 25)).toBe(1);
    expect(pageCount(26, 25)).toBe(2);
    expect(pageCount(132, 25)).toBe(6);
  });

  it('builds a query string from the values that are set', () => {
    expect(queryString({ page: 2, pageSize: 25, q: 'ana roy', status: undefined })).toBe(
      '?page=2&pageSize=25&q=ana+roy',
    );
    expect(queryString({ q: '', status: undefined })).toBe('');
    expect(queryString({ q: 'a&b=c' })).toBe('?q=a%26b%3Dc');
  });
});

describe('product helpers', () => {
  it('finds the price range and the stock of all variants', () => {
    const many = product({
      variants: [variant({ price: 2500, inventory: 3 }), variant({ id: 2, price: 1200, inventory: 0 }), variant({ id: 3, price: 4000, inventory: 7 })],
    });
    expect(priceRange(many)).toEqual({ min: 1200, max: 4000 });
    expect(totalStock(many)).toBe(10);
    expect(priceRange(product({ variants: [] }))).toBeNull();
    expect(totalStock(product({ variants: [] }))).toBe(0);
  });

  it('shows a thumbnail only for an absolute URL', () => {
    expect(thumbnailUrl(product({ images: [{ src: 'https://cdn.example.com/a.jpg', alt: '' }] }))).toBe(
      'https://cdn.example.com/a.jpg',
    );
    expect(thumbnailUrl(product({ images: [{ src: '/images/a.jpg', alt: '' }] }))).toBeNull();
    expect(thumbnailUrl(product({ images: [{ src: 'javascript:alert(1)', alt: '' }] }))).toBeNull();
    expect(
      thumbnailUrl(
        product({ images: [{ src: '/a.jpg', alt: '' }], variants: [variant({ image: 'http://x.example/v.png' })] }),
      ),
    ).toBe('http://x.example/v.png');
  });

  it('cleans a list of labels', () => {
    expect(cleanLabels([' vegan ', 'spf', '', 'vegan', '  ', 'SPF'])).toEqual(['vegan', 'spf', 'SPF']);
  });
});

describe('audit helpers', () => {
  it('writes a value as text', () => {
    expect(auditValue('pending')).toBe('pending');
    expect(auditValue('')).toBe('empty');
    expect(auditValue(null)).toBe('none');
    expect(auditValue(1250)).toBe('1250');
    expect(auditValue(false)).toBe('false');
    expect(auditValue(['a', 'b'])).toBe('["a","b"]');
  });

  it('links an entry to its screen', () => {
    expect(auditTargetPath('order', 'ORO-1832')).toBe('/orders/ORO-1832');
    expect(auditTargetPath('product', 'skin-tint')).toBe('/products/skin-tint');
    expect(auditTargetPath('variant', 'skin-tint/100101')).toBe('/products/skin-tint');
    expect(auditTargetPath('page', 'home')).toBe('/content/pages/home');
    expect(auditTargetPath('site', 'site')).toBe('/content/site');
    expect(auditTargetPath('coupon', 'x')).toBeNull();
  });

  it('links a collection and an article to their screens', () => {
    expect(auditTargetPath('collection', 'gift-sets', 'collection.update')).toBe('/collections/gift-sets');
    expect(auditTargetPath('article', 'morning-ritual', 'article.create')).toBe('/articles/morning-ritual');
    expect(auditTargetPath('page', 'about', 'page.create')).toBe('/content/pages/about');
    expect(auditTargetPath('product', 'skin-tint', 'product.create')).toBe('/products/skin-tint');
  });

  it('does not link to something that was deleted, except a variant, whose product is still there', () => {
    for (const type of ['product', 'collection', 'article', 'page']) {
      expect(auditTargetPath(type, 'x', `${type}.delete`)).toBeNull();
    }
    expect(auditTargetPath('variant', 'skin-tint/12', 'variant.delete')).toBe('/products/skin-tint');
    expect(auditTargetPath('variant', 'skin-tint/12', 'variant.create')).toBe('/products/skin-tint');
  });

  it('names every action and target type the API writes', () => {
    const actions = [
      'order.update', 'order.event', 'product.create', 'product.update', 'product.delete', 'variant.create',
      'variant.update', 'variant.delete', 'collection.create', 'collection.update', 'collection.delete',
      'article.create', 'article.update', 'article.delete', 'page.create', 'page.update', 'page.delete', 'site.update',
    ];
    for (const action of actions) expect(auditActionLabel(action), action).not.toBe(action);
    for (const type of ['order', 'product', 'variant', 'collection', 'article', 'page', 'site']) {
      expect(auditTargetLabel(type), type).not.toBe(type);
    }
    expect(auditActionLabel('refund.create')).toBe('refund.create');
    expect(auditTargetLabel('refund')).toBe('refund');
  });
});
