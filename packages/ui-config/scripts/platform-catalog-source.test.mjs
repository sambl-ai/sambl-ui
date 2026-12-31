import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'vitest';
import { createPlatformCatalogSource } from './platform-catalog-source.mjs';

test('ESM and CJS catalogs lazily load unusual mode names as own properties', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sambl-platform-catalog-'));
  const platforms = ['web', '__proto__', 'constructor', 'toString', '../quote"\nmode'];
  const moduleNames = Object.fromEntries(platforms.map((mode, index) => [mode, `mode-${index}`]));
  const platformImports = Object.fromEntries(
    platforms.map((mode) => [mode, `@sambl/ui-config/${moduleNames[mode]}`]),
  );
  const recipeMetadata = Object.fromEntries([['__proto__', { variantMap: {}, defaults: {} }]]);
  try {
    await writeFile(join(root, 'package.json'), '{"type":"module"}');
    for (const mode of platforms) {
      const directory = join(root, moduleNames[mode]);
      const config = JSON.stringify({ platform: { mode } });
      await mkdir(directory);
      await writeFile(join(directory, 'index.js'), `export const config = ${config};`);
      await writeFile(join(directory, 'index.cjs'), `exports.config = ${config};`);
    }
    for (const commonJs of [false, true]) {
      const catalogPath = join(root, `index.${commonJs ? 'cjs' : 'js'}`);
      await writeFile(
        catalogPath,
        createPlatformCatalogSource({
          platforms,
          moduleNames,
          platformImports,
          recipeMetadata,
          commonJs,
        }),
      );
      const catalog = await import(pathToFileURL(catalogPath).href);
      assert.deepEqual(catalog.platforms, platforms);
      assert.ok(Object.hasOwn(catalog.recipeMetadata, '__proto__'));
      for (const mode of platforms) {
        assert.ok(Object.hasOwn(catalog.platformImports, mode));
        assert.equal(catalog.platformImports[mode], platformImports[mode]);
        assert.equal((await catalog.loadPlatformConfig(mode)).platform.mode, mode);
      }
      await assert.rejects(catalog.loadPlatformConfig('valueOf'), /Unknown platform mode/);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
