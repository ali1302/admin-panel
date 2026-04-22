import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Prefer 127.0.0.1 over localhost on Windows: Node may listen on IPv4 only while "localhost"
  // resolves to ::1 first, so the proxy would fail to reach the API.
  const apiProxyTarget = env.VITE_API_PROXY_TARGET?.trim() || 'http://127.0.0.1:4000'

  const apiProxy = {
    '/api': {
      target: apiProxyTarget,
      changeOrigin: true,
    },
  }

  return {
    plugins: [react()],
    server: {
      host: true,
      port: 5173,
      strictPort: false,
      proxy: apiProxy,
    },
    preview: {
      host: true,
      port: 4173,
      strictPort: false,
      proxy: apiProxy,
    },
  }
})
