import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { opening } from '../../sites/opening.mjs'
// One build. scripts/build.mjs stamps it once per partner site.
export default defineConfig({ plugins: [react(), opening], publicDir: '../../sites/shared/public', build: { outDir: 'build', emptyOutDir: true, target: 'es2022', rollupOptions: { external: ['/site.js'] } } })
