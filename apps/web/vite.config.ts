import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        /**
         * Split vendor code from application code.
         *
         * React and React Query change only when we deliberately upgrade them,
         * whereas app code changes on every deploy. Separate chunks mean a
         * normal release invalidates only the small app chunk, and returning
         * users keep the cached vendor bundles.
         *
         * Recharts is deliberately NOT listed: it is already split out by the
         * dynamic import in ProgressCard, and naming it here would pull it back
         * into an eagerly-loaded chunk.
         */
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'query-vendor': ['@tanstack/react-query'],
        },
      },
    },
  },
});
