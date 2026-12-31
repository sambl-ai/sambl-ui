import { defineConfig } from 'tsdown';

export default defineConfig({
  clean: true,
  dts: true,
  entry: { index: 'src/index.ts', 'ui-code-api': 'src/generated/ui-code-api.ts' },
  format: ['esm', 'cjs'],
  loader: { '.svg': 'dataurl' },
  minify: true,
  outDir: 'dist',
  target: 'es2022',
  unbundle: true,
});
