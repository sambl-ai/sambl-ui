import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { samblUi } from '@sambl/ui-config/vite';
import { build } from 'vite';

const docsRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const tempRoot = join(docsRoot, '.temp/bundle-smoke');
const uiDist = join(docsRoot, '../../packages/ui/dist');
const require = createRequire(import.meta.url);
const packageRequire = createRequire(join(docsRoot, '../../packages/ui/package.json'));
const ui = require('@sambl/ui');
const manifest = JSON.parse(
  await readFile(join(docsRoot, '../../packages/ui/package.json'), 'utf8'),
);
assert.deepEqual(Object.keys(manifest.exports), ['.', './ui-code-api']);
assert.equal(
  require('@sambl/ui/ui-code-api').uiCodeApiManifest.components.board.exportName,
  'Board',
);
assert.equal(ui.defaultSystem, undefined, 'The UI package must not embed a starter system');

async function filesIn(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await filesIn(path)));
    else files.push(path);
  }
  return files;
}
const packageFiles = await filesIn(uiDist);
assert.equal(packageFiles.filter((path) => path.endsWith('.css')).length, 0);
assert.ok(!packageFiles.some((path) => path.includes('/unstyled/')), 'No duplicate module graph');
assert.ok(!packageFiles.some((path) => path.includes('/generated/recipe-css/')));
assert.ok(!packageFiles.some((path) => path.endsWith('/generated/system.mjs')));
for (const path of packageFiles.filter((path) => /\.[cm]js$/.test(path))) {
  const source = await readFile(path, 'utf8');
  assert.doesNotMatch(source, /import\s*['"][^'"]+\.css['"]/, `${path} imports styles`);
}

function sizeOf(value) {
  const bytes = Buffer.from(value);
  return {
    raw: bytes.byteLength,
    gzip: gzipSync(bytes).byteLength,
    brotli: brotliCompressSync(bytes).byteLength,
  };
}

async function bundle(source, name, externalStyles = false) {
  await mkdir(tempRoot, { recursive: true });
  const entry = join(tempRoot, `${name}.tsx`);
  const outDir = join(tempRoot, name);
  await writeFile(entry, source);
  const modules = new Set();
  await build({
    configFile: false,
    root: docsRoot,
    logLevel: 'error',
    plugins: [
      ...(externalStyles ? [samblUi({ scan: entry, typesOut: false })] : []),
      {
        name: 'record-consumer-modules',
        generateBundle(_options, outputs) {
          for (const chunk of Object.values(outputs)) {
            if (chunk.type === 'chunk')
              for (const id of Object.keys(chunk.modules)) modules.add(id);
          }
        },
      },
    ],
    build: {
      cssCodeSplit: true,
      emptyOutDir: true,
      outDir,
      rollupOptions: {
        input: entry,
        preserveEntrySignatures: 'strict',
        external: ['react', 'react-dom', 'react/jsx-runtime', /^@ark-ui\/react(?:\/.*)?$/],
        output: { entryFileNames: `${name}.js` },
      },
    },
  });
  const files = await filesIn(outDir);
  const scripts = files.filter((path) => path.endsWith('.js'));
  const css = files.filter((path) => path.endsWith('.css'));
  assert.ok(scripts.length > 0, `${name} must emit JavaScript`);
  assert.equal(css.length, externalStyles ? 1 : 0, `${name} stylesheet count`);
  const stylesheet = externalStyles ? await readFile(css[0], 'utf8') : '';
  const javascript = (await Promise.all(scripts.map((path) => readFile(path, 'utf8')))).join('\n');
  return { javascript, stylesheet, modules: [...modules] };
}

const bareEntry = (name) =>
  `import { Button } from '${name}';\nexport const ButtonRoot = Button.Root;\n`;
const bare = await bundle(bareEntry('@sambl/ui'), 'button-only');
assert.doesNotMatch(bare.javascript, /--(?:colors|fonts|font-sizes)-core-/);
assert.doesNotMatch(bare.javascript, /list-style:\s*none/, 'A bare component must not embed reset');
assert.ok(!bare.modules.some((id) => id.includes('/ui-config/')));
assert.ok(!bare.modules.some((id) => id.includes('/ui-code-api.')));
assert.ok(!bare.modules.some((id) => /generated\/(style-system|system|recipe-css)/.test(id)));

const web = packageRequire('@sambl/ui-config/web').config;
assert.equal(web.platform.mode, 'web');
const buttonEntry = (path) => `import { createElement } from 'react';
import { Button, SamblProvider } from '@sambl/ui';
import config from '${path}';
export const App = () => createElement(SamblProvider, { config }, createElement(Button.Root, {}, 'Continue'));
`;
const configured = await bundle(buttonEntry('@sambl/ui-config/web'), 'configured-button');
const platformModules = configured.modules.filter((id) => id.includes('/dist/platforms/'));
assert.ok(platformModules.length > 0);
assert.ok(
  platformModules.every((id) => id.includes('/platforms/web/')),
  `A web consumer must not include other platform configs: ${platformModules.join(', ')}`,
);
assert.ok(!configured.modules.some((id) => /ui-config\/dist\/(index|src-)/.test(id)));
assert.doesNotMatch(web.css, /data-platform[=\]]/);
assert.ok(!JSON.stringify(web.conditions).includes('data-platform'));
assert.match(web.css, /\.button__root/);
assert.match(configured.javascript, /list-style:\s*none/, 'Provider includes its optional reset');

// Exercise the production CLI on the same source as the full web bundle.
const entry = join(tempRoot, 'selected-button.tsx');
const target = join(tempRoot, 'sambl-config.ts');
const selectedSource = buttonEntry('./sambl-config');
await writeFile(entry, selectedSource);
const selection = JSON.parse(
  execFileSync(
    process.execPath,
    [
      packageRequire.resolve('@sambl/ui-config/cli'),
      '--scan',
      entry,
      '--platform',
      'web',
      '--runtime-out',
      target,
    ],
    { encoding: 'utf8' },
  ),
);
assert.deepEqual(selection.recipes, ['button', 'loader']);
const selected = await bundle(selectedSource, 'selected-button');
assert.ok(
  !selected.modules.some((id) => /ui-config\/dist\/|@babel\/|token-contract\/dist\//.test(id)),
);
assert.match(selected.javascript, /\.button__root/);
assert.match(selected.javascript, /\.loader__root/);
assert.doesNotMatch(selected.javascript, /\.(?:accordion|input|slider)__root/);
assert.ok(selected.javascript.length < configured.javascript.length / 3);
// Compare the same application including the extracted asset. Compression is per HTTP response.
const vite = await bundle(buttonEntry('@sambl/ui-config/web'), 'vite-button', true);
assert.match(vite.stylesheet, /\.button__root--size_700/);
assert.match(vite.stylesheet, /\.loader__root/);
assert.doesNotMatch(vite.stylesheet, /\.button__root--size_400/);
assert.doesNotMatch(vite.javascript, /\.button__root|--colors-core-palette-brand-400/);
assert.ok(!vite.modules.some((id) => /ui-config\/dist\/|@babel\/|token-contract\/dist\//.test(id)));
const js = sizeOf(vite.javascript);
const css = sizeOf(vite.stylesheet);
const total = { raw: js.raw + css.raw, gzip: js.gzip + css.gzip, brotli: js.brotli + css.brotli };
const report = {
  vite: { js, css, total },
  selectedJavaScript: sizeOf(selected.javascript),
  selectedConfig: {
    recipes: selection.recipes,
    bytes: selection.bytes,
    cssBytes: selection.cssBytes,
  },
  initialJavaScript: sizeOf(bare.javascript),
  initialCss: { raw: 0, gzip: 0, brotli: 0 },
  deferredCss: { raw: 0, gzip: 0, brotli: 0 },
  deferredCssFiles: 0,
  configuredJavaScript: sizeOf(configured.javascript),
  webConfig: sizeOf(JSON.stringify(web)),
  webCss: sizeOf(web.css),
};
const reportPath = process.argv
  .find((argument) => argument.startsWith('--report-json='))
  ?.slice(14);
if (reportPath) await writeFile(reportPath, JSON.stringify(report, null, 2));
process.stdout.write(
  `Bare Button: ${report.initialJavaScript.raw} B JS, 0 B CSS; web config: ${report.webConfig.raw} B data (${report.webCss.raw} B CSS); configured Button: ${report.configuredJavaScript.raw} B JS, selected Button: ${report.selectedJavaScript.raw} B JS\n`,
);
