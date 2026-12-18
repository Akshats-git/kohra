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
      // Let repeat drivers cache the engine independently of the road and shader code.
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /three\.core\.js$/, priority: 2 },
            { name: 'three-webgl', test: /three\.module\.js$/, priority: 1 },
          ],
        },
      },
      onwarn(warning, warn) {
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE' && warning.message.includes('use client'))
          return
        warn(warning)
      },
    },
  },
})
