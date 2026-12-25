import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { resolve } from 'node:path';
import { cpSync, existsSync } from 'node:fs';
// `npm run build` makes dist/: the website at / and the game at /play/ (relative paths, works from any folder).
// `npm run build:single` packs the game into one HTML file at dist-single/play/index.html.
const voices = { name: 'voices', closeBundle() { if (existsSync('dist/voice')) cpSync('dist/voice', 'dist/play/voice', { recursive: true }); } };
export default defineConfig(({ mode }) => mode === 'single'
  ? { base: './', plugins: [viteSingleFile()], build: { outDir: 'dist-single', assetsInlineLimit: 1e8, copyPublicDir: false, target: 'es2022', rollupOptions: { input: resolve(__dirname, 'play/index.html') } } }
  : { base: './', plugins: [voices], build: { target: 'es2022', chunkSizeWarningLimit: 1200, rollupOptions: { input: { site: resolve(__dirname, 'index.html'), play: resolve(__dirname, 'play/index.html') }, output: { manualChunks: { three: ['three'] } } } } });
