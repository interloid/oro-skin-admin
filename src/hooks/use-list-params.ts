import { useCallback } from 'react';
import { useSearchParams } from 'react-router';
import { readPage } from '@/lib/paging';

/**
 * The state of a list (search, filters, page) lives in the address bar, so the back button, a reload
 * and a shared link keep it. Changing anything but the page goes back to page 1. Defaults are left out
 * of the address.
 */
export function useListParams() {
  const [params, setParams] = useSearchParams();

  const update = useCallback(
    (changes: Record<string, string | number | null>) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (!('page' in changes)) next.delete('page');
          for (const [key, value] of Object.entries(changes)) {
            const text = value === null ? '' : String(value);
            if (text && !(key === 'page' && text === '1')) next.set(key, text);
            else next.delete(key);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  return {
    page: readPage(params.get('page')),
    get: (key: string) => params.get(key) ?? '',
    update,
    setPage: (page: number) => update({ page }),
  };
}
