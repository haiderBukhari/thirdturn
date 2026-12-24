import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { opening } from '../../sites/opening.mjs'
import { viteSingleFile } from 'vite-plugin-singlefile'
// Default: one self-contained HTML file. No network, no credentials, opens from disk.
// --mode live: the clinic site, served by services/src/server.ts next to the official agent runtime.
export default defineConfig(({ mode }) => mode === 'live'
  ? { plugins: [react(), opening], publicDir: '../../sites/shared/public', build: { outDir: 'build', emptyOutDir: true, target: 'es2022', rollupOptions: { input: 'live.html', external: ['/site.js'] } } }
  : { plugins: [react(), opening, viteSingleFile()], publicDir: false, build: { assetsInlineLimit: 1_000_000, target: 'es2022' }, server: { port: 5178, fs: { allow: ['../..'] } } })
