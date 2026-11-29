import type { AdminProduct } from './schemas';

/** Pure helpers for the product screens. */

/** The lowest and the highest variant price, minor units. Null for a product without variants. */
export function priceRange(product: AdminProduct): { min: number; max: number } | null {
  if (product.variants.length === 0) return null;
  const prices = product.variants.map((variant) => variant.price);
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

export function totalStock(product: AdminProduct): number {
  return product.variants.reduce((sum, variant) => sum + variant.inventory, 0);
}

/**
 * The image to show as a thumbnail, or null. Only an absolute http(s) URL can be shown: a path such as
 * `/images/x.jpg` belongs to the storefront's domain, which the portal does not know.
 */
export function thumbnailUrl(product: AdminProduct): string | null {
  const candidates = [product.images[0]?.src, ...product.variants.map((variant) => variant.image)];
  for (const candidate of candidates) {
    if (candidate && /^https?:\/\//i.test(candidate)) return candidate;
  }
  return null;
}

/**
 * Trims the labels and drops empty and repeated ones (the API refuses a repeated entry).
 * The first spelling wins.
 */
export function cleanLabels(labels: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const label of labels) {
    const text = label.trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    result.push(text);
  }
  return result;
}

/**
 * The text of an HTML fragment, for a preview. The HTML is parsed into a separate, inert document
 * (`DOMParser`): scripts do not run and images do not load there, and only the text is read back.
 * It is never put into the page as HTML.
 */
export function htmlToPlainText(html: string): string {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  for (const node of parsed.querySelectorAll('script, style, template')) node.remove();
  for (const node of parsed.querySelectorAll('br')) node.replaceWith('\n');
  for (const node of parsed.querySelectorAll('p, div, li, h1, h2, h3, h4, h5, h6, tr, blockquote')) {
    node.append('\n');
  }
  return (parsed.body.textContent ?? '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
