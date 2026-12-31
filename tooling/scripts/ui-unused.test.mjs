import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { auditGraph, publicSourceEntries } from './ui-unused.mjs';

const prefix = 'packages/example/';
const edge = (resolved, extras = {}) => ({
  resolved: `${prefix}${resolved}`,
  followable: true,
  matchesDoNotFollow: false,
  coreModule: false,
  ...extras,
});
const module = (source, dependencies = []) => ({
  source: `${prefix}${source}`,
  dependencies,
});

test('public entries retain exported modules, bin modules, dynamic imports and type imports', () => {
  const modules = [
    module('src/index.ts', [
      edge('src/button.ts'),
      edge('src/types.ts', { dependencyTypes: ['type-only'] }),
    ]),
    module('src/button.ts', [edge('src/lazy.ts', { dynamic: true })]),
    module('src/lazy.ts'),
    module('src/types.ts'),
    module('bin/tool.mjs', [edge('src/tool.ts')]),
    module('src/tool.ts'),
    module('src/dead.ts'),
  ];
  const files = modules.map((item) => item.source);
  const result = auditGraph(
    modules,
    [`${prefix}src/index.ts`, `${prefix}bin/tool.mjs`],
    files,
    prefix,
  );
  assert.deepEqual(result.unreferenced, [`${prefix}src/dead.ts`]);
  assert.deepEqual(result.unresolved, []);
});

test('tests keep their own script helpers without treating unused source as production', () => {
  const modules = [
    module('src/index.ts'),
    module('src/unused.ts'),
    module('scripts/check.mjs', [edge('scripts/fixture.mjs')]),
    module('scripts/fixture.mjs'),
    module('templates/example/src/index.tsx'),
  ];
  const files = modules.map((item) => item.source);
  const result = auditGraph(modules, [`${prefix}src/index.ts`], files, prefix, [
    `${prefix}scripts/check.mjs`,
  ]);
  assert.deepEqual(result.unreferenced, [`${prefix}src/unused.ts`]);
});

test('unresolved local source imports fail closed while external imports remain outside the graph', () => {
  const modules = [
    module('src/index.ts', [
      { module: './missing', couldNotResolve: true },
      { module: '@sambl/ui', couldNotResolve: true },
    ]),
  ];
  const result = auditGraph(modules, [`${prefix}src/index.ts`], [`${prefix}src/index.ts`], prefix);
  assert.deepEqual(result.unresolved, [`${prefix}src/index.ts: ./missing`]);
});

test('public ESM, CJS, type and bin paths resolve to declared source entries', () => {
  const manifest = {
    name: '@example/ui',
    main: './dist/index.cjs',
    exports: {
      '.': {
        import: { types: './dist/index.d.mts', default: './dist/index.mjs' },
        require: { types: './dist/index.d.cts', default: './dist/index.cjs' },
      },
      './client': { types: './dist/client.d.ts' },
      './platforms': './dist/platforms/index.js',
    },
  };
  assert.deepEqual(publicSourceEntries(manifest, { index: 'src/index.ts' }), ['src/index.ts']);
  manifest.exports['./other'] = './dist/other.js';
  assert.throws(
    () => publicSourceEntries(manifest, { index: 'src/index.ts' }),
    /without source entry/,
  );
});
