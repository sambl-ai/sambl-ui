import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { samblUi } from '@sambl/ui-config/vite';
import { build, createServer } from 'vite';

async function eventually(label, check) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await check()) return;
    await delay(100);
  }
  throw new Error(`Sambl project was not updated for ${label}`);
}

const page = (size) => `import * as UI from '@sambl/ui';
export const page = <UI.Button.Root size="${size}">Save</UI.Button.Root>;`;

export async function verifyProjectDefaults(parent, contract, cli) {
  const root = join(parent, 'client');
  const common = join(parent, 'common');
  await mkdir(join(root, 'pages'), { recursive: true });
  await mkdir(common);
  const wrapper = join(root, 'node_modules/@acme/wrapper');
  await mkdir(wrapper, { recursive: true });
  await writeFile(
    join(wrapper, 'package.json'),
    JSON.stringify({
      name: '@acme/wrapper',
      type: 'module',
      exports: './index.js',
      dependencies: { '@acme/widgets': '*' },
      optionalDependencies: { 'absent-package': '*' },
    }),
  );
  await writeFile(join(wrapper, 'index.js'), "export * from '@acme/widgets';");
  const installed = join(root, 'node_modules/@acme/widgets');
  await mkdir(installed, { recursive: true });
  await writeFile(
    join(installed, 'package.json'),
    JSON.stringify({
      name: '@acme/widgets',
      type: 'module',
      exports: './index.js',
      peerDependencies: { '@sambl/ui': '*' },
    }),
  );
  await writeFile(join(installed, 'index.js'), "export { tick } from './tick.js';");
  await writeFile(
    join(installed, 'tick.js'),
    `import { jsx } from 'react/jsx-runtime';
    import { Checkbox } from '@sambl/ui';
    export const tick = () => jsx(Checkbox.Root, {size:'400'});`,
  );
  await writeFile(join(installed, 'unused.js'), "export { Slider } from '@sambl/ui';");
  const types = join(root, 'sambl.d.ts');
  const project = join(root, 'design.json');
  const overrides = join(root, 'sambl.config.json');
  const entry = join(root, 'main.ts');
  const route = join(root, 'pages/route.ts');
  const widget = join(common, 'widget.tsx');
  await writeFile(
    entry,
    "export { default } from 'virtual:sambl-ui-config'; export * from './pages/route'; export * from '@acme/wrapper';",
  );
  await writeFile(route, "export const lazy = () => import('shared/barrel');");
  await writeFile(join(common, 'barrel.ts'), "export * from './widget';");
  await writeFile(widget, page('400'));
  const settings = {
    root,
    configFile: false,
    logLevel: 'error',
    resolve: { alias: { shared: common } },
  };
  const server = await createServer({
    ...settings,
    plugins: [samblUi()],
    server: { middlewareMode: true, fs: { allow: [parent] } },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const readTypes = () => readFile(types, 'utf8');
    assert.match(await readTypes(), /GeneratedStyleTokens/);
    await writeFile(project, JSON.stringify(contract));
    await eventually('new contract before first page', async () =>
      (await readTypes()).includes('"900"'),
    );
    const config = {
      components: {
        'project-card': { variants: { density: { loose: { root: { padding: '2px' } } } } },
      },
    };
    await writeFile(overrides, JSON.stringify(config));
    await eventually('new config before first page', async () =>
      (await readTypes()).includes('"loose"'),
    );
    await writeFile(overrides, '{}');
    await eventually(
      'changed config before first page',
      async () => !(await readTypes()).includes('"loose"'),
    );
    execFileSync(process.execPath, [cli, 'typegen', '--check'], { cwd: root });
    const original = (await stat(types)).mtimeMs;
    const css = async () =>
      (await server.transformRequest('virtual:sambl-ui-config/styles.css')).code;
    assert.match(await css(), /\.checkbox__root--size_400/);
    assert.doesNotMatch(await css(), /\.slider__root|\.checkbox__root--size_600/);
    assert.match(await css(), /\.button__root--size_400/);
    assert.doesNotMatch(await css(), /\.button__root--size_900/);
    await writeFile(widget, page('900'));
    await eventually('aliased module edit', async () =>
      (await css()).includes('.button__root--size_900'),
    );
    assert.doesNotMatch(await css(), /\.button__root--size_400/);
    await rm(widget);
    await eventually('deleted linked file', async () => !(await css()).includes('.button__root'));
    await writeFile(widget, page('900'));
    await eventually('recreated linked file', async () =>
      (await css()).includes('.button__root--size_900'),
    );
    await writeFile(route, 'export const lazy = null;');
    await eventually('removed link', async () => !(await css()).includes('.button__root'));
    await writeFile(route, "export * from 'shared/barrel';");
    await eventually('restored link', async () =>
      (await css()).includes('.button__root--size_900'),
    );
    assert.equal((await stat(types)).mtimeMs, original);
  } finally {
    await server.close();
  }
  await rm(types);
  const output = await build({
    ...settings,
    plugins: [
      samblUi(),
      {
        name: 'check-early-types',
        async buildStart() {
          assert.match(await readFile(types, 'utf8'), /"900"/);
        },
      },
    ],
    build: {
      write: false,
      rollupOptions: {
        input: entry,
        preserveEntrySignatures: 'strict',
        external: ['react', 'react/jsx-runtime', '@sambl/ui'],
      },
    },
  });
  const css = output.output.find((file) => file.fileName.endsWith('.css'))?.source;
  assert.match(css, /\.checkbox__root--size_400/);
  assert.doesNotMatch(css, /\.slider__root|\.checkbox__root--size_600/);
  assert.match(css, /\.button__root--size_900/);
  assert.doesNotMatch(css, /\.button__root--size_400/);
}
