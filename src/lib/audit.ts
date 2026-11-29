/** A value of the audit log as text: a text as it is, nothing as "none", anything else as JSON. */
export function auditValue(value: unknown): string {
  if (value === null || value === undefined) return 'none';
  if (typeof value === 'string') return value === '' ? 'empty' : value;
  return JSON.stringify(value);
}

/** The screen that shows the thing an audit entry is about, or null when there is none. */
export function auditTargetPath(targetType: string, targetId: string): string | null {
  switch (targetType) {
    case 'order':
      return `/orders/${encodeURIComponent(targetId)}`;
    case 'product':
      return `/products/${encodeURIComponent(targetId)}`;
    case 'variant':
      // `<handle>/<variant id>`: the variant is edited on its product's page
      return `/products/${encodeURIComponent(targetId.split('/')[0] ?? '')}`;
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
  'product.update': 'Product changed',
  'variant.update': 'Variant changed',
  'page.update': 'Page saved',
  'site.update': 'Site settings saved',
};

export function auditActionLabel(action: string): string {
  return ACTIONS[action] ?? action;
}
