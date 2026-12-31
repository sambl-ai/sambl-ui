import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const docsRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const packageRequire = createRequire(join(docsRoot, '../../packages/ui/package.json'));
const { createDefaultTokenContract } = packageRequire('@sambl/token-contract');
const { compileUiConfigPlatforms, createUiConfigPlatformsArchive } =
  packageRequire('@sambl/ui-config');
const compilerRequire = createRequire(packageRequire.resolve('@sambl/ui-config'));
const { unzipSync, strFromU8 } = compilerRequire('fflate');
const root = join(docsRoot, '.temp/config-archive-smoke');
await rm(root, { recursive: true, force: true });
await mkdir(root, { recursive: true });
const contract = createDefaultTokenContract();
delete contract.modeCollections['size-class'].media.breakpoints.md.platforms.apple.maxWidth;
contract.components.items.button.size['900'] = {
  root: { 'min-size': { type: 'number', value: 43 } },
};
const compilations = compileUiConfigPlatforms(contract);
for (const compilation of Object.values(compilations))
  assert.deepEqual(
    compilation.diagnostics.filter((issue) => issue.severity === 'error'),
    [],
  );
const archive = createUiConfigPlatformsArchive(compilations);
const files = unzipSync(archive);
const manifest = JSON.parse(strFromU8(files['platforms.json']));
assert.deepEqual(Object.keys(manifest).sort(), Object.keys(compilations).sort());
assert.ok(!Object.keys(files).some((path) => path.endsWith('.css')));
assert.ok(!Object.keys(files).some((path) => path.endsWith('/system.ts')));
assert.ok(!Object.keys(files).some((path) => path.startsWith('source/')));
for (const [path, bytes] of Object.entries(files)) {
  const target = join(root, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, bytes);
}
const modulePath = manifest.web;
assert.equal(typeof modulePath, 'string');
const entry = join(root, 'entry.tsx');
await writeFile(
  entry,
  `import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Button, SamblProvider } from '@sambl/ui';
import config from '${modulePath}';
export const render = (resetCss = true) => renderToStaticMarkup(createElement(SamblProvider, { config, resetCss, children: createElement(Button.Root, {size: '900', padding: {base: '300', md: '500'}}, 'Archive button') }));
`,
);
const checkTypes = async (include) => {
  const tsconfig = {
    extends: join(docsRoot, 'tsconfig.json'),
    compilerOptions: { noEmit: true, incremental: false },
    include,
  };
  await writeFile(join(root, 'tsconfig.json'), JSON.stringify(tsconfig));
  execFileSync('pnpm', ['exec', 'tsc', '-p', join(root, 'tsconfig.json')], {
    cwd: docsRoot,
    stdio: 'inherit',
  });
};
await writeFile(
  join(root, 'apple-only.ts'),
  `import config from '${manifest.apple}';
import type { MediaCondition } from '@sambl/ui';
export const valid: MediaCondition = 'md';
// @ts-expect-error Apple defines only the lower bound for md.
export const unavailable: MediaCondition = 'maxMd';
export default config;
`,
);
await checkTypes(['./apple-only.ts']);
await writeFile(
  join(root, 'switch-platforms.ts'),
  `import web from '${modulePath}';
import type { MediaCondition } from '@sambl/ui';
export const selectConfig = async (apple: boolean) => apple ? (await import('${manifest.apple}')).default : web;
export const webCondition: MediaCondition = 'maxMd';
// @ts-expect-error Neither platform registers this condition.
export const unknown: MediaCondition = 'missingBreakpoint';
`,
);
await checkTypes(['./entry.tsx', './switch-platforms.ts']);
const modules = new Set();
await build({
  configFile: false,
  root: docsRoot,
  logLevel: 'error',
  plugins: [
    {
      name: 'check-selected-archive-platform',
      generateBundle(_options, outputs) {
        for (const chunk of Object.values(outputs))
          if (chunk.type === 'chunk') for (const id of Object.keys(chunk.modules)) modules.add(id);
      },
    },
  ],
  build: {
    outDir: join(root, 'client'),
    rollupOptions: { input: entry, preserveEntrySignatures: 'strict' },
  },
});
const assets = await readdir(join(root, 'client/assets'));
assert.equal(assets.filter((file) => file.endsWith('.css')).length, 0);
const bundledPlatformModules = [...modules].filter((path) => path.includes('/platforms/'));
assert.ok(bundledPlatformModules.length > 0);
assert.ok(bundledPlatformModules.every((path) => path.includes('/platforms/web/')));
await build({
  configFile: false,
  root: docsRoot,
  logLevel: 'error',
  ssr: { noExternal: ['@sambl/ui'] },
  build: {
    ssr: entry,
    outDir: join(root, 'server'),
    rollupOptions: { output: { entryFileNames: 'entry.mjs' } },
  },
});
const { render } = await import(pathToFileURL(join(root, 'server/entry.mjs')).href);
const html = render();
assert.match(html, /button__root--size_900/);
assert.match(html, /Archive button/);
assert.match(html, /data-sambl-config="web"/);
assert.match(html, /data-sambl-reset/);
assert.match(html, /list-style:\s*none/);
assert.match(html, /--sizes-components-items-button-size-900-root-min-size:43px/);
assert.match(html, /@media/);
const withoutReset = render(false);
assert.doesNotMatch(withoutReset, /data-sambl-reset/);
assert.match(withoutReset, /data-sambl-config="web"/);
assert.match(withoutReset, /Archive button/);
assert.match(strFromU8(files['README.md']), /No CSS or type import/);
const raw = Object.values(files).reduce((sum, bytes) => sum + bytes.byteLength, 0);
process.stdout.write(
  `Platform config ZIP: ${archive.byteLength} B compressed, ${raw} B extracted; selected web client bundle, types, SSR and resetCss=false passed\n`,
);
