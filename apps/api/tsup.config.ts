import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['server.ts'],
  outDir: 'dist',
  format: ['esm'],
  platform: 'node',
  target: 'node20',
  sourcemap: true,
  clean: true,
  splitting: false,
  skipNodeModulesBundle: true,
  noExternal: ['@swing/shared', '@swing/core'],
})
