import {defineConfig} from 'vite'
import {attachRooms} from './server/rooms.ts'

export default defineConfig({
  plugins:[{
    name:'kohra-rooms',
    configureServer(server){if(server.httpServer)attachRooms(server.httpServer)},
    configurePreviewServer(server){attachRooms(server.httpServer)},
  }],
  build:{
    rolldownOptions:{
      onwarn(warning, warn) {
        if(warning.code==='MODULE_LEVEL_DIRECTIVE' && warning.message.includes('use client'))return
        warn(warning)
      }
    }
  },
})
