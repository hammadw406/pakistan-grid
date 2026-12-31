import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
// two pages: the site, and the 3D presentation that runs inside it
export default defineConfig({ base: './', plugins: [react()], build: { chunkSizeWarningLimit: 3000, rollupOptions: { input: { home: 'index.html', show: 'show/index.html' } } }, test: { include: ['show/**/*.test.ts'] } })
