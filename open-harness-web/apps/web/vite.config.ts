import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

const gatewayPort = Number(process.env.OHW_PORT ?? 4310)
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [vue(), tailwindcss()],
  server: {
    host: '127.0.0.1', port: Number(process.env.OHW_WEB_PORT ?? 5173), strictPort: true,
    proxy: Object.fromEntries(['/health', '/api'].map(path => [path, { target: `http://127.0.0.1:${gatewayPort}` }])),
  },
  build: {
    outDir: fileURLToPath(new URL('../../dist/web', import.meta.url)), emptyOutDir: true,
    sourcemap: true,
  },
})
