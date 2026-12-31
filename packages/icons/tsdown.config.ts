import { defineConfig } from 'tsdown';

export default defineConfig({
  clean: true,
  entry: { index: 'src/index.ts', mono: 'src/mono.ts', color: 'src/color.ts' },
  format: ['esm'],
  dts: true,
  minify: true,
  target: 'es2022',
  fixedExtension: false,
});
