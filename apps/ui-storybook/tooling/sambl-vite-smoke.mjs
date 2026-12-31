import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { samblUi } from '@sambl/ui-config/vite';
import { createServer } from 'vite';
import { verifyReachableRecipes } from './sambl-vite-graph-smoke.mjs';
import { verifyProjectDefaults } from './sambl-vite-project-smoke.mjs';
import { verifyViteClientBuild, verifyViteSsrBuild } from './sambl-vite-ssr-smoke.mjs';
import { verifyViteWatchBuild } from './sambl-vite-watch-smoke.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
await mkdir(join(root, '.temp'), { recursive: true });
const project = await mkdtemp(join(root, '.temp/sambl-vite-'));
const source = join(project, 'src');
const button = join(source, 'app.tsx');
const extra = join(source, 'extra.tsx');
const cliOutput = join(project, 'cli-config.mjs');
const virtualId = 'virtual:sambl-ui-config';
const stylesheetId = `${virtualId}/styles.css`;
const buttonSource = (
  label,
  props = {},
) => `import { Box, Button, SamblProvider, Typography } from '@sambl/ui';
import config from '@sambl/ui-config/web';
import { createElement } from 'react';
export const App = () => createElement(SamblProvider, { config },
  createElement(Box, { padding: '100' },
    createElement(Typography, { preset: 'text.300.default' }, 'Title'),
    createElement(Button.Root, ${JSON.stringify(props)}, '${label}')));
`;

async function waitForConfig(server, ready, description) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const module = await server.ssrLoadModule(virtualId);
    if (ready(module.config)) return module;
    await delay(100);
  }
  throw new Error(`Timed out waiting for ${description}`);
}

const waitForRecipe = (server, name, present) =>
  waitForConfig(
    server,
    (config) => Object.hasOwn(config.recipeDefinitions, name) === present,
    `${name} recipe change`,
  );

async function waitForClientCss(server, ready, description) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const code = (await server.transformRequest(stylesheetId))?.code;
    if (code && ready(code)) return code;
    await delay(100);
  }
  throw new Error(`Client stylesheet did not reflect ${description}`);
}

async function waitForClientRecipe(server, name, present) {
  return waitForClientCss(
    server,
    (code) => code.includes(`.${name}__root`) === present,
    `${present ? 'addition' : 'removal'} of ${name}`,
  );
}

function recipes(module) {
  return Object.keys(module.config.recipeDefinitions).sort();
}

async function cliConfig() {
  execFileSync(
    process.execPath,
    [
      require.resolve('@sambl/ui-config/cli'),
      '--scan',
      source,
      '--platform',
      'web',
      '--runtime-out',
      cliOutput,
    ],
    { cwd: project, stdio: 'pipe' },
  );
  return (await import(pathToFileURL(cliOutput).href)).default;
}

await mkdir(source, { recursive: true });
await writeFile(button, buttonSource('Continue'));
let server;
try {
  server = await createServer({
    configFile: false,
    root: project,
    logLevel: 'error',
    plugins: [samblUi()],
    server: { middlewareMode: true },
    optimizeDeps: { noDiscovery: true },
  });
  const initial = await server.ssrLoadModule(virtualId);
  assert.deepEqual(recipes(initial), ['button', 'loader']);
  assert.equal(initial.config.css, '');
  await waitForClientRecipe(server, 'button', true);
  assert.match((await server.transformRequest(virtualId)).code, /styles\.css/);
  const clientNode = server.environments.client.moduleGraph.getModuleById(`\0${virtualId}`);
  const cssNode = server.environments.client.moduleGraph.getModuleById(`\0${stylesheetId}`);
  assert.ok(clientNode);
  assert.ok(cssNode);
  const unchangedTimestamp = clientNode.lastInvalidationTimestamp;
  assert.deepEqual(initial.config.platform, { collection: 'platform', mode: 'web' });
  assert.ok(Object.hasOwn(initial.config.styleTokens.spacing, '100'));
  assert.ok(Object.hasOwn(initial.config.typography, 'text.300.default'));
  assert.deepEqual((await server.ssrLoadModule('@sambl/ui-config/web')).config, initial.config);

  const changed = once(server.watcher, 'change', { signal: AbortSignal.timeout(10_000) });
  await writeFile(button, buttonSource('Save'));
  await changed;
  await delay(300);
  assert.strictEqual(await server.ssrLoadModule(virtualId), initial);
  assert.equal(clientNode.lastInvalidationTimestamp, unchangedTimestamp);
  assert.equal(cssNode.lastInvalidationTimestamp, unchangedTimestamp);
  await waitForClientRecipe(server, 'slider', false);

  // Same imports, different axes. Both client CSS and SSR class indices must be refreshed.
  await writeFile(
    button,
    buttonSource('Save', { size: '400', variant: 'secondary', intent: 'neutral' }),
  );
  await waitForClientCss(
    server,
    (css) => css.includes('.button__root--size_400') && !css.includes('.button__root--size_700'),
    'Button size change',
  );
  await waitForConfig(
    server,
    (config) =>
      config.recipeDefinitions.button.css.compounds.some(
        ({ when }) => when.variant === 'secondary' && when.intent === 'neutral',
      ),
    'Button intent change',
  );

  const added = once(server.watcher, 'add', { signal: AbortSignal.timeout(10_000) });
  await writeFile(extra, "import { Slider } from '@sambl/ui'; export const extra = Slider.Root;\n");
  await added;
  const withSlider = await waitForRecipe(server, 'slider', true);
  await waitForClientRecipe(server, 'slider', true);
  assert.deepEqual(recipes(withSlider), ['button', 'loader', 'slider']);
  assert.deepEqual((await server.ssrLoadModule('@sambl/ui-config/web')).config, withSlider.config);

  const updated = once(server.watcher, 'change', { signal: AbortSignal.timeout(10_000) });
  await writeFile(extra, "import { Input } from '@sambl/ui'; export const extra = Input.Root;\n");
  await updated;
  const withInput = await waitForRecipe(server, 'input', true);
  await waitForClientRecipe(server, 'input', true);
  await waitForClientRecipe(server, 'slider', false);
  assert.deepEqual(recipes(withInput), ['button', 'input', 'loader']);

  const removed = once(server.watcher, 'unlink', { signal: AbortSignal.timeout(10_000) });
  await rm(extra);
  await removed;
  const final = await waitForRecipe(server, 'input', false);
  await waitForClientRecipe(server, 'input', false);
  assert.deepEqual(recipes(final), ['button', 'loader']);
  const cli = await cliConfig();
  assert.deepEqual(final.config, { ...cli, css: '' });
  assert.equal((await server.transformRequest(stylesheetId)).code.includes('.button__root'), true);
} finally {
  await server?.close();
}

const { createDefaultTokenContract } = createRequire(require.resolve('@sambl/ui-config/cli'))(
  '@sambl/token-contract',
);
const contract = createDefaultTokenContract();
const contractFile = join(project, 'project.json');
const overrideFile = join(project, 'overrides.json');
await writeFile(contractFile, JSON.stringify(contract));
await writeFile(overrideFile, '{}');
const appleServer = await createServer({
  configFile: false,
  root: project,
  logLevel: 'error',
  plugins: [
    samblUi({
      platform: 'apple',
      contract: 'project.json',
      config: 'overrides.json',
      scan: false,
      components: ['Button'],
    }),
  ],
  server: { middlewareMode: true },
  optimizeDeps: { noDiscovery: true },
});
try {
  const apple = (await appleServer.ssrLoadModule('@sambl/ui-config/apple')).config;
  assert.equal(apple.platform.mode, 'apple');
  assert.equal(apple.css, '');
  assert.deepEqual(apple, (await appleServer.ssrLoadModule(virtualId)).config);
  assert.ok(!apple.recipeDefinitions.button.variantMap.size.includes('900'));
  contract.components.items.button.size['900'] = {
    root: { 'min-size': { type: 'number', value: 43 } },
  };
  await writeFile(contractFile, JSON.stringify(contract));
  await waitForConfig(
    appleServer,
    (config) => config.recipeDefinitions.button.variantMap.size.includes('900'),
    'contract size',
  );
  const beforeCss = (await appleServer.transformRequest(stylesheetId)).code;
  const beforeJs = JSON.stringify((await appleServer.ssrLoadModule(virtualId)).config);
  await delay(10);
  contract.core.palette.brand['400'].value.values.light = '#123456';
  await writeFile(contractFile, JSON.stringify(contract));
  await waitForClientCss(appleServer, (code) => code.includes('#123456'), 'core color change');
  assert.notEqual((await appleServer.transformRequest(stylesheetId)).code, beforeCss);
  assert.ok(
    JSON.stringify((await appleServer.ssrLoadModule(virtualId)).config) === beforeJs,
    'A token value edit should update CSS without changing runtime config data',
  );
  await writeFile(
    overrideFile,
    JSON.stringify({ modeSelectors: { theme: { dark: '[data-night] &' } } }),
  );
  await waitForClientCss(appleServer, (code) => code.includes('[data-night]'), 'override selector');
  const changed = await appleServer.ssrLoadModule(virtualId);
  assert.equal(changed.config.platform.mode, 'apple');
  assert.ok(changed.config.recipeDefinitions.button.variantMap.size.includes('900'));
  await assert.rejects(
    appleServer.ssrLoadModule('@sambl/ui-config/web'),
    /configured for @sambl\/ui-config\/apple/,
  );
} finally {
  await appleServer.close();
}

const inlineServer = await createServer({
  configFile: false,
  root: project,
  logLevel: 'error',
  plugins: [samblUi({ stylesheet: 'inline' })],
  server: { middlewareMode: true },
  optimizeDeps: { noDiscovery: true },
});
try {
  const inline = await inlineServer.ssrLoadModule(virtualId);
  assert.match(inline.config.css, /\.button__root/);
  assert.doesNotMatch((await inlineServer.transformRequest(virtualId)).code, /styles\.css/);
} finally {
  await inlineServer.close();
}

await verifyViteClientBuild(project, button);
await verifyViteSsrBuild(project, button);
await verifyViteWatchBuild(project, button, contract);

await verifyReachableRecipes(project, waitForClientRecipe);
await verifyProjectDefaults(project, contract, require.resolve('@sambl/ui-config/cli'));

await rm(project, { recursive: true, force: true });
process.stdout.write('Vite plugin dev updates, CLI parity and production bundle passed\n');
