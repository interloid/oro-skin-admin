import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// The API's CORS allows exactly http://localhost:5173, so the port is fixed: a silent move to another
// port would only show up as CORS errors.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
  build: {
    rolldownOptions: {
      output: {
        // The libraries change far less often than the screens, so they get chunks of their own: a new
        // version of the portal leaves them in the browser's cache. Every screen is a chunk too (App.tsx).
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 30 },
            { name: 'router', test: /node_modules[\\/]react-router[\\/]/, priority: 20 },
            { name: 'data', test: /node_modules[\\/](zod|@tanstack)[\\/]/, priority: 20 },
            { name: 'sentry', test: /node_modules[\\/]@sentry[\\/]/, priority: 20 },
          ],
        },
      },
    },
  },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
