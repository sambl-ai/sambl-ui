import { defineConfig } from 'tsdown';

export default defineConfig({
  clean: true,
  entry: { index: 'src/index.ts', cli: 'src/cli.ts' },
  format: ['esm'],
  dts: true,
  target: 'es2022',
  deps: {
    neverBundle: ['css-tree', 'csso'],
    alwaysBundle: ['svgo'],
    // Keep the vendored optimizer's transitive surface explicit for license review.
    onlyBundle: [
      'svgo',
      'boolbase',
      'css-what',
      'domelementtype',
      'domhandler',
      'domutils',
      'entities',
      'dom-serializer',
      'css-select',
      'nth-check',
      'sax',
    ],
  },
  fixedExtension: false,
});
