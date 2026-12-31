import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { samblUi } from '@sambl/ui-config/vite';
import { build } from 'vite';

// The server and client must agree on stylesheet ownership and how to link the asset.
export async function verifyViteClientBuild(project, button) {
  const output = join(project, 'dist');
  const modules = new Set();
  await build({
    configFile: false,
    root: project,
    logLevel: 'error',
    plugins: [
      samblUi(),
      {
        name: 'inspect-sambl-bundle',
        generateBundle(_options, bundle) {
          for (const chunk of Object.values(bundle))
            if (chunk.type === 'chunk')
              for (const id of Object.keys(chunk.modules)) modules.add(id);
        },
      },
    ],
    build: {
      outDir: output,
      manifest: true,
      rollupOptions: {
        input: button,
        preserveEntrySignatures: 'strict',
        external: ['react', 'react-dom', 'react/jsx-runtime', /^@ark-ui\/react(?:\/.*)?$/],
        output: { entryFileNames: 'app.js' },
      },
    },
  });
  const files = (await readdir(output, { recursive: true })).filter((file) => file.endsWith('.js'));
  assert.ok(files.length > 0);
  const bundled = (
    await Promise.all(files.map((file) => readFile(join(output, file), 'utf8')))
  ).join('\n');
  const cssFiles = (await readdir(output, { recursive: true })).filter((file) =>
    file.endsWith('.css'),
  );
  assert.ok(cssFiles.length > 0, 'Vite must extract the generated stylesheet');
  const css = (
    await Promise.all(cssFiles.map((file) => readFile(join(output, file), 'utf8')))
  ).join('\n');
  assert.match(css, /\.button__root--size_400/);
  assert.doesNotMatch(css, /\.button__root--size_700/);
  assert.match(css, /\.loader__root/);
  assert.doesNotMatch(css, /\.slider__root/);
  assert.doesNotMatch(bundled, /@layer recipes\.slots/);
  const manifest = JSON.parse(await readFile(join(output, '.vite/manifest.json'), 'utf8'));
  assert.ok(
    Object.values(manifest).some(
      (entry) => entry.isEntry && entry.css?.some((file) => file.endsWith('.css')),
    ),
    'The client manifest must expose the stylesheet for an SSR framework',
  );
  assert.ok(![...modules].some((id) => /ui-config\/dist\/|@babel\/|token-contract\/dist/.test(id)));
  assert.ok(
    Buffer.byteLength(bundled) < 250_000,
    'Button build should retain the selective budget',
  );
}

export async function verifyViteSsrBuild(project, button) {
  const output = join(project, 'server-dist');
  await build({
    configFile: false,
    root: project,
    logLevel: 'error',
    plugins: [samblUi()],
    build: {
      ssr: button,
      outDir: output,
      rollupOptions: {
        external: ['react', 'react-dom', 'react/jsx-runtime', /^@ark-ui\/react(?:\/.*)?$/],
      },
    },
  });
  const files = (await readdir(output, { recursive: true })).filter((file) => file.endsWith('.js'));
  assert.ok(files.length > 0);
  const bundle = (
    await Promise.all(files.map((file) => readFile(join(output, file), 'utf8')))
  ).join('\n');
  assert.ok(/"css":\s*""/.test(bundle), 'SSR bundle must share the empty CSS field');
  assert.doesNotMatch(bundle, /@layer recipes\.slots/);
}
