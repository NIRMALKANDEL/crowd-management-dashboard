import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Kloudspot staging backend. In dev, /api is proxied here so the browser
// never hits CORS; on Vercel the same is done by vercel.json rewrites.
const BACKEND = 'https://hiring-dev.internal.kloudspot.com';

export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'demo' ? [viteSingleFile()] : [])],
  server: {
    proxy: {
      '/api': { target: BACKEND, changeOrigin: true, secure: true },
    },
  },
  build: { outDir: mode === 'demo' ? 'dist-demo' : 'dist' },
}));
