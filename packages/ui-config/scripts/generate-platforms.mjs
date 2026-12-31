import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDefaultTokenContract } from '@sambl/token-contract';
import {
  compileUiConfigPlatforms,
  createUiRuntimeConfig,
  platformModuleName,
} from '../dist/index.js';
import { createPlatformCatalogSource } from './platform-catalog-source.mjs';

const directory = fileURLToPath(new URL('../dist/platforms/', import.meta.url));
const compilations = compileUiConfigPlatforms(createDefaultTokenContract());
const platforms = Object.keys(compilations);
const platformImports = Object.fromEntries(
  platforms.map((mode) => [mode, `@sambl/ui-config/${platformModuleName(mode)}`]),
);
const runtimeConfigs = Object.fromEntries(
  Object.entries(compilations).map(([mode, compilation]) => {
    const errors = compilation.diagnostics.filter((issue) => issue.severity === 'error');
    if (errors.length)
      throw new Error(
        `Platform ${mode} failed compilation: ${errors.map((issue) => `${issue.path}: ${issue.message}`).join('; ')}`,
      );
    return [mode, createUiRuntimeConfig(compilation)];
  }),
);

await rm(directory, { recursive: true, force: true });
await mkdir(directory, { recursive: true });
for (const [mode, config] of Object.entries(runtimeConfigs)) {
  const target = join(directory, platformModuleName(mode));
  const json = JSON.stringify(config);
  await mkdir(target, { recursive: true });
  await Promise.all([
    writeFile(join(target, 'index.js'), `export const config = ${json};\nexport default config;\n`),
    // Node >=22.18 supports require(esm) for these synchronous data-only modules.
    // Keep statically detectable named exports for consumers using import() on the CJS catalog.
    writeFile(
      join(target, 'index.cjs'),
      `"use strict";\nconst { config } = require('./index.js');\nexports.config = config;\nexports.default = config;\n`,
    ),
    writeFile(
      join(target, 'index.d.ts'),
      "import type { UiRuntimeConfig } from '../../index.js';\nexport declare const config: UiRuntimeConfig;\nexport default config;\n",
    ),
    writeFile(
      join(target, 'index.d.cts'),
      "import type { UiRuntimeConfig } from '../../index.cjs';\nexport declare const config: UiRuntimeConfig;\nexport default config;\n",
    ),
  ]);
}
const metadata = { platforms, platformImports };
const firstConfig = Object.values(runtimeConfigs)[0];
const recipeMetadata = Object.fromEntries(
  Object.entries(firstConfig?.recipeDefinitions ?? {}).map(([name, definition]) => {
    const axes = Object.keys(definition.variantMap);
    const variantCases = [
      ...new Map(
        definition.css.compounds
          .filter(({ when }) => axes.length > 1 && axes.every((axis) => axis in when))
          .map(({ when }) => [axes.map((axis) => when[axis]).join('\u0000'), when]),
      ).values(),
    ];
    return [
      name,
      {
        variantMap: definition.variantMap,
        defaults: definition.css.defaults,
        ...(variantCases.length ? { variantCases } : {}),
      },
    ];
  }),
);
const catalog = {
  platforms,
  platformImports,
  recipeMetadata,
  moduleNames: Object.fromEntries(platforms.map((mode) => [mode, platformModuleName(mode)])),
};
await Promise.all([
  writeFile(join(directory, 'index.js'), createPlatformCatalogSource(catalog)),
  writeFile(
    join(directory, 'index.cjs'),
    createPlatformCatalogSource({ ...catalog, commonJs: true }),
  ),
  ...['index.d.ts', 'index.d.cts'].map((file) =>
    writeFile(
      join(directory, file),
      `import type { UiRuntimeConfig } from '../index.${file.endsWith('cts') ? 'cjs' : 'js'}';\nexport declare const platforms: readonly ${JSON.stringify(platforms)};\nexport declare const platformImports: ${JSON.stringify(platformImports)};\nexport declare const recipeMetadata: Record<string, {variantMap: Record<string, string[]>; defaults: Record<string, string>; variantCases?: Record<string, string>[]}>;\nexport declare function loadPlatformConfig(mode: string): Promise<UiRuntimeConfig>;\n`,
    ),
  ),
  writeFile(join(directory, 'manifest.json'), `${JSON.stringify(metadata, null, 2)}\n`),
]);
process.stdout.write(`Generated independent UI configs: ${platforms.join(', ')}\n`);
