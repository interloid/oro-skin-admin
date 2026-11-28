const DEFAULT_API_URL = 'http://localhost:4000/api';

/** The base of every API call, without a trailing slash. Not a secret. */
export const API_URL: string = (
  (import.meta.env.VITE_API_URL as string | undefined)?.trim() || DEFAULT_API_URL
).replace(/\/+$/, '');
