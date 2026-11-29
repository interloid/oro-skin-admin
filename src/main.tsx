// Must stay the first import: Sentry starts before the router in App.tsx is created.
import { sentryEnabled } from './instrument';
import * as Sentry from '@sentry/react';
import { StrictMode } from 'react';
import { createRoot, type RootOptions } from 'react-dom/client';
import { App } from './App';
import './index.css';

// React's own reporting of these errors is replaced by the hooks, so each one still logs to the console.
const sentryRootOptions: RootOptions = {
  onUncaughtError: Sentry.reactErrorHandler((error, errorInfo) => {
    console.error('Uncaught error', error, errorInfo.componentStack);
  }),
  onCaughtError: Sentry.reactErrorHandler((error, errorInfo) => {
    console.error('Caught error', error, errorInfo.componentStack);
  }),
  onRecoverableError: Sentry.reactErrorHandler((error, errorInfo) => {
    console.error('Recoverable error', error, errorInfo.componentStack);
  }),
};

createRoot(document.getElementById('root')!, sentryEnabled ? sentryRootOptions : undefined).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
