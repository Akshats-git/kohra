import { defineConfig } from 'vite'
import { attachRooms } from './server/rooms.ts'
import { reviewRoute } from './server/api.ts'

export default defineConfig({
  plugins: [
    {
      name: 'kohra-rooms',
      configureServer(server) {
        if (server.httpServer) attachRooms(server.httpServer)
        server.middlewares.use('/api/review', reviewRoute())
      },
      configurePreviewServer(server) {
        attachRooms(server.httpServer)
        server.middlewares.use('/api/review', reviewRoute())
      },
    },
  ],
  build: {
    rolldownOptions: {
      onwarn(warning, warn) {
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE' && warning.message.includes('use client'))
          return
        warn(warning)
      },
    },
  },
})
