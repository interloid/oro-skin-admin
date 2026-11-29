/** A value of the audit log as text: a text as it is, nothing as "none", anything else as JSON. */
export function auditValue(value: unknown): string {
  if (value === null || value === undefined) return 'none';
  if (typeof value === 'string') return value === '' ? 'empty' : value;
  return JSON.stringify(value);
}

/**
 * The screen that shows the thing an audit entry is about, or null when there is none. A deleted
 * product, collection, article or page has no screen any more. A deleted variant still has one: its
 * product's.
 */
export function auditTargetPath(targetType: string, targetId: string, action = ''): string | null {
  if (action.endsWith('.delete') && targetType !== 'variant') return null;
  switch (targetType) {
    case 'order':
      return `/orders/${encodeURIComponent(targetId)}`;
    case 'product':
      return `/products/${encodeURIComponent(targetId)}`;
    case 'variant':
      // `<handle>/<variant id>`: the variant is edited on its product's page
      return `/products/${encodeURIComponent(targetId.split('/')[0] ?? '')}`;
    case 'collection':
      return `/collections/${encodeURIComponent(targetId)}`;
    case 'article':
      return `/articles/${encodeURIComponent(targetId)}`;
    case 'page':
      return `/content/pages/${encodeURIComponent(targetId)}`;
    case 'site':
      return '/content/site';
    default:
      return null;
  }
}

const ACTIONS: Record<string, string> = {
  'order.update': 'Order changed',
  'order.event': 'Timeline note added',
  'product.create': 'Product created',
  'product.update': 'Product changed',
  'product.delete': 'Product deleted',
  'variant.create': 'Variant added',
  'variant.update': 'Variant changed',
  'variant.delete': 'Variant deleted',
  'collection.create': 'Collection created',
  'collection.update': 'Collection changed',
  'collection.delete': 'Collection deleted',
  'article.create': 'Article created',
  'article.update': 'Article changed',
  'article.delete': 'Article deleted',
  'page.create': 'Page created',
  'page.update': 'Page saved',
  'page.delete': 'Page deleted',
  'site.update': 'Site settings saved',
};

export function auditActionLabel(action: string): string {
  return ACTIONS[action] ?? action;
}

const TARGETS: Record<string, string> = {
  order: 'Order',
  product: 'Product',
  variant: 'Variant',
  collection: 'Collection',
  article: 'Article',
  page: 'Page',
  site: 'Site settings',
};

export function auditTargetLabel(targetType: string): string {
  return TARGETS[targetType] ?? targetType;
}
