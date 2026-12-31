import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveConfig } from 'vite';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { htmlModule, sourcePaths } from '../vite/internal/entries';

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(await realpath(tmpdir()), 'sambl-vite-entries-'));
  await mkdir(join(root, 'src'));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

it('prefers HTML over conventional main files and ignores comments, data scripts and remote URLs', async () => {
  const config = await resolveConfig({ root, configFile: false }, 'serve');
  expect(sourcePaths(config).entries).toEqual([]);
  const main = join(root, 'src/main.tsx');
  await writeFile(main, '');
  expect(sourcePaths(config).entries).toEqual([main]);
  const html = join(root, 'index.html');
  const source = `<!--<script type="module" src="./ignored.js"></script>-->
    <script type="application/json">{"src":"ignored.js"}</script>
    <script src="https://example.org/remote.js" type="module"></script>
    <script src='src/main.tsx' type=module></script>
    <script type="module">import './bootstrap.js'</script>`;
  await writeFile(html, source);
  expect(sourcePaths(config).entries).toEqual([html]);
  expect(htmlModule(source)).toBe('import "./src/main.tsx"\n;\nimport \'./bootstrap.js\'');
});

it('finds the app router behind TanStack Start virtual entries in dev and production', async () => {
  const router = join(root, 'src/router.tsx');
  const client = join(root, 'src/client.tsx');
  await writeFile(router, "import './routeTree.gen'");
  await writeFile(client, "import '#tanstack-router-entry'");
  const alias = { '#tanstack-router-entry': router, 'virtual:tanstack-start-client-entry': client };
  for (const command of ['serve', 'build'] as const) {
    const index =
      command === 'serve'
        ? 'virtual:tanstack-start-dev-client-entry'
        : 'virtual:tanstack-start-client-entry';
    const config = await resolveConfig(
      {
        root,
        configFile: false,
        resolve: { alias },
        build: { rolldownOptions: { input: { index } } },
      },
      command,
    );
    expect(sourcePaths(config).entries.sort()).toEqual([client, router]);
  }
});
