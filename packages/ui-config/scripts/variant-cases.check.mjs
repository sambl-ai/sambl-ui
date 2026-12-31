import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { loadPlatformConfig, platformImports, recipeMetadata } from '../dist/platforms/index.js';

test('each platform uses the same config via import, require and both catalog loaders', async () => {
  const require = createRequire(import.meta.url);
  const common = require('../dist/platforms/index.cjs');
  for (const [mode, specifier] of Object.entries(platformImports)) {
    const esm = await import(specifier);
    const cjs = require(specifier);
    assert.equal(esm.config.platform.mode, mode);
    assert.equal(esm.default, esm.config);
    assert.equal(cjs.config, esm.config);
    assert.equal(cjs.default, esm.config);
    assert.equal(await common.loadPlatformConfig(mode), esm.config);
    assert.equal(await loadPlatformConfig(mode), esm.config);
  }
});

test('platform catalog retains legal compound selector cases', () => {
  const loader = recipeMetadata.loader;
  assert.equal(loader.variantCases.length, 16);
  assert.deepEqual(
    loader.variantCases.filter((entry) => entry.variant === 'static'),
    [
      { tone: 'dark', variant: 'static' },
      { tone: 'light', variant: 'static' },
    ],
  );
  assert.equal(
    loader.variantCases.some((entry) => entry.tone === 'brand' && entry.variant === 'static'),
    false,
  );
  assert.equal(recipeMetadata.button.variantCases, undefined);
  assert.equal(recipeMetadata['shared-progress-surface'].variantCases.length, 16);
});
