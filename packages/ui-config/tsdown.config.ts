import { defineConfig } from 'tsdown';

export default defineConfig({
  clean: true,
  dts: true,
  deps: { neverBundle: ['vite'] },
  entry: {
    index: 'src/index.ts',
    cli: 'src/cli.ts',
    vite: 'src/vite/index.ts',
    next: 'src/next/index.ts',
  },
  copy: ['src/vite/client.d.ts'],
  fixedExtension: false,
  // Turbo restores dist in place. Overwrite private chunks instead of accumulating old hashes.
  hash: false,
  // Keep shared declarations (including index.d.ts) separate from public entry points.
  outputOptions: (options) => ({
    ...options,
    chunkFileNames:
      typeof options.chunkFileNames === 'string'
        ? `internal/${options.chunkFileNames}`
        : options.chunkFileNames,
  }),
  format: ['esm', 'cjs'],
  outDir: 'dist',
  target: 'es2022',
});
