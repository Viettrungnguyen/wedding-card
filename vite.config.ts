import { defineConfig } from 'vite';
export default defineConfig({
  build: { target: 'es2022', assetsInlineLimit:0, chunkSizeWarningLimit: 650 },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (outgoing, incoming) => {
            // Vite and the local Worker use separate ports. Retain rejection of
            // foreign origins, while forwarding same-origin development requests.
            const origin = incoming.headers.origin;
            if (origin && new URL(origin).host === incoming.headers.host) outgoing.removeHeader('origin');
          });
        },
      },
    },
  },
});
