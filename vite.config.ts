import { createProfiles } from './server/profiles.mjs';
import { defineConfig } from 'vite';

import { createWall } from './server/wall.mjs';
import type { ViteDevServer, PreviewServer } from 'vite';

function attachApi(server: ViteDevServer | PreviewServer) {
  const wall = createWall();
  const profiles = createProfiles();
  server.middlewares.use('/api/marks', wall.api);
  server.middlewares.use('/api/profiles', profiles.api);
  server.httpServer?.once('close', wall.close);
  server.httpServer?.once('close', profiles.close);
}

export default defineConfig({
  plugins: [{ name: 'portfolio-api', configureServer: attachApi, configurePreviewServer: attachApi }],
  server: {
    watch: { ignored: ['**/.wall-data/**', '**/scratch/**'] },
    host: true,
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.wall-data/**', '**/*.sqlite*'] },
    port: 5173,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    rollupOptions: {
      output: { manualChunks: { three: ['three'] } },
    },
  },
});
