/**
 * Starts Sentry. Imported first in `src/main.tsx`, before the router in `src/App.tsx` is created.
 * Without `VITE_SENTRY_DSN` (and always under Vitest) nothing is started and nothing is sent.
 * Vite writes the DSN into the bundle at build time: set it before `npm run build`.
 */
import * as Sentry from '@sentry/react';
import { useEffect } from 'react';
import { createRoutesFromChildren, matchRoutes, useLocation, useNavigationType } from 'react-router';
import { API_URL } from '@/lib/env';
import { sentryDsn, sentryOptions } from '@/lib/sentry-options';

const dsn = sentryDsn(import.meta.env.VITE_SENTRY_DSN, import.meta.env.MODE);

/** True when Sentry was started. `main.tsx` adds the root error hooks only then. */
export const sentryEnabled = dsn !== undefined;

if (dsn) {
  Sentry.init({
    ...sentryOptions({
      dsn,
      environment: import.meta.env.VITE_SENTRY_ENVIRONMENT,
      mode: import.meta.env.MODE,
      dev: import.meta.env.DEV,
      apiUrl: API_URL,
      base: window.location.origin,
    }),
    // Names each trace after the route (`/orders/:orderId`), not the URL. Works with the router that
    // `App.tsx` makes through `Sentry.wrapCreateBrowserRouter`.
    integrations: [
      // console.warn and console.error (including React's error hooks in main.tsx) go to Sentry Logs.
      Sentry.consoleLoggingIntegration({ levels: ['warn', 'error'] }),
      Sentry.reactRouterBrowserTracingIntegration({
        useEffect,
        useLocation,
        useNavigationType,
        createRoutesFromChildren,
        matchRoutes,
      }),
    ],
  });
}
