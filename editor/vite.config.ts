import { defineConfig } from 'vitest/config';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  // o editor usa o formato e a validação do app principal (../devocional/src/core)
  server: { fs: { allow: ['..'] } },
  build: {
    target: 'es2020',
    outDir: 'dist',
    // SDK da Anthropic + zod: tudo local no APK, o tamanho não pesa
    chunkSizeWarningLimit: 900,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
