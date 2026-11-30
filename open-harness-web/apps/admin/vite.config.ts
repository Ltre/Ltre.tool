import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [vue(), tailwindcss()],
  cacheDir: fileURLToPath(new URL('../../node_modules/.vite-admin-' + Number(process.env.OHW_ADMIN_WEB_PORT ?? 5175), import.meta.url)),
  server: {
    host: '127.0.0.1', port: Number(process.env.OHW_ADMIN_WEB_PORT ?? 5175), strictPort: true,
    fs: { allow: ['.', '../../packages', '../../node_modules'].map(path => fileURLToPath(new URL(path, import.meta.url))) },
    proxy: Object.fromEntries(['/health', '/api'].map(path => [path, { target: `http://127.0.0.1:${process.env.OHW_ADMIN_PORT ?? 4315}`, changeOrigin: false }])),
  },
  build: { outDir: fileURLToPath(new URL('../../dist/admin', import.meta.url)), emptyOutDir: true, sourcemap: true },
})
