import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from "node:path"

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const mock = mode === 'mock'
  const port = Number(process.env.HUTAO_WEB_PORT || (mock ? 5174 : 5173))
  const apiPort = Number(process.env.HUTAO_API_PORT || 3000)

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('HUTAO_WEB_PORT 必须是 1 到 65535 的整数')
  }

  return {
    css: {
      postcss: {
        plugins: [],
      },
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "src"),
      }
    },
    plugins: [vue()],
    server: {
      host: '127.0.0.1',
      port,
      strictPort: true,
      proxy: mock ? undefined : {
        '/api/v1': `http://127.0.0.1:${apiPort}`,
      },
    },
  }
})
