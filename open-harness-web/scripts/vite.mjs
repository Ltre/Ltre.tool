import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'
const site = process.env.OHW_SITE === 'admin' ? 'admin' : 'web'
const server = await createServer({ configFile: fileURLToPath(new URL('../apps/' + site + '/vite.config.ts', import.meta.url)) })
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { void server.close() })
await server.listen()
server.printUrls()
