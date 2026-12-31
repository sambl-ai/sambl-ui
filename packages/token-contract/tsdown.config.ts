import { defineConfig } from 'tsdown';

export default defineConfig({
  clean: true,
  dts: true,
  entry: {
    agent: 'src/agent/index.ts',
    compile: 'src/compile/index.ts',
    contracts: 'src/contracts/index.ts',
    defaults: 'src/defaults/index.ts',
    index: 'src/index.ts',
    introspection: 'src/introspection/index.ts',
    'ui-code': 'src/ui-code/index.ts',
    'ui-code-cli': 'src/agent/ui-code-cli.ts',
    manifest: 'src/manifest/index.ts',
    palette: 'src/palette/index.ts',
    validation: 'src/validation/index.ts',
  },
  fixedExtension: false,
  format: ['esm', 'cjs'],
  outDir: 'dist',
  target: 'es2022',
});
