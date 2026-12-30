import { defineConfig } from 'vite';

import { createWall } from './server/wall.mjs';
import type { ViteDevServer, PreviewServer } from 'vite';

function attachWall(server: ViteDevServer | PreviewServer) {
  const wall = createWall();
  server.middlewares.use('/api/marks', wall.api);
  server.httpServer?.once('close', wall.close);
}

export default defineConfig({
  plugins: [{ name: 'mark-wall', configureServer: attachWall, configurePreviewServer: attachWall }],
  server: {
    watch: { ignored: ['**/.wall-data/**'] },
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
