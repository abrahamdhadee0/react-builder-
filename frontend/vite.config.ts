import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Dev proxy: browser -> Vite (:5173) -> api-gateway. No CORS needed in dev.
// GATEWAY_URL        where api-gateway listens (default http://localhost:8080)
// GATEWAY_STRIP_API  set to "true" if the gateway exposes /auth, /projects ...
//                    without the /api prefix (the prefix is then stripped).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.GATEWAY_URL || 'http://localhost:8080'
  const strip = env.GATEWAY_STRIP_API === 'true'
  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target,
          changeOrigin: true,
          rewrite: (p: string) => (strip ? p.replace(/^\/api/, '') : p),
          // keep SSE chunks flowing
          configure: (proxy) => {
            proxy.on('proxyRes', (res) => {
              if (String(res.headers['content-type'] ?? '').includes('text/event-stream')) {
                res.headers['cache-control'] = 'no-cache'
                res.headers['x-accel-buffering'] = 'no'
              }
            })
          },
        },
      },
    },
    build: { chunkSizeWarningLimit: 900 },
  }
})
