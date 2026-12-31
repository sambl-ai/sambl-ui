import { mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, createServer } from 'vite';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { samblUi } from '../vite';

let root: string;
const html = '<script type="module" src="/main.ts"></script>';
const config = "import config from '@sambl/ui-config/web';";

beforeEach(async () => {
  root = await mkdtemp(join(await realpath(tmpdir()), 'sambl-ui-vite-'));
  await Promise.all([
    writeFile(join(root, 'index.html'), html),
    writeFile(
      join(root, 'main.ts'),
      `${config} import { Button } from '@sambl/ui'; console.log(config, Button);`,
    ),
    writeFile(
      join(root, 'unused.ts'),
      "import { Textarea } from '@sambl/ui'; export { Textarea };",
    ),
  ]);
});
afterEach(async () => {
  await rm(root, { force: true, recursive: true });
});

it('builds a stylesheet from the app entry without bundling unreferenced components', async () => {
  await build({
    root,
    configFile: false,
    logLevel: 'silent',
    plugins: [samblUi()],
    build: { minify: false, rolldownOptions: { external: ['@sambl/ui'] } },
  });
  const assets = join(root, 'dist', 'assets');
  const names = await readdir(assets);
  const read = async (ext: string) =>
    (
      await Promise.all(
        names
          .filter((name) => name.endsWith(ext))
          .map((name) => readFile(join(assets, name), 'utf8')),
      )
    ).join('\n');
  const css = await read('.css');
  expect(css).toContain('.button__root');
  expect(css).not.toContain('.textarea__root');
  expect(await read('.js')).not.toContain('.button__root');
});

it('provides the inline runtime in dev and rejects multiple active platforms', async () => {
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'silent',
    plugins: [samblUi({ stylesheet: 'inline' })],
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    await server.transformIndexHtml('/index.html', html);
    const runtime = await server.transformRequest('@sambl/ui-config/web');
    expect(runtime?.code).toContain('.button__root');
    expect(runtime?.code).not.toContain('.textarea__root');
    await expect(server.transformRequest('@sambl/ui-config/apple')).rejects.toThrow(
      'Cannot also import',
    );
  } finally {
    await server.close();
  }
});

it('discovers project config created before the watcher reports ready', async () => {
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'silent',
    plugins: [samblUi()],
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const types = join(root, 'sambl.d.ts');
    expect(await readFile(types, 'utf8')).not.toContain('"loose"');
    const stylesheet = 'virtual:sambl-ui-config/styles.css';
    expect((await server.transformRequest(stylesheet))?.code).not.toContain('[data-test-dark]');
    await writeFile(
      join(root, 'sambl.config.json'),
      JSON.stringify({
        modeSelectors: { theme: { dark: '[data-test-dark] &' } },
        components: {
          'project-card': { variants: { density: { loose: { root: { padding: '2px' } } } } },
        },
      }),
    );
    // The no-op watcher emits no add event. The ready hook must reconcile the new file.
    server.watcher.emit('ready');
    await vi.waitFor(async () => {
      expect(await readFile(types, 'utf8')).toContain('"loose"');
      expect((await server.transformRequest(stylesheet))?.code).toContain('[data-test-dark]');
    });
  } finally {
    await server.close();
  }
});

it('rejects an accidentally duplicated plugin before emitting assets', async () => {
  await expect(
    build({ root, configFile: false, logLevel: 'silent', plugins: [samblUi(), samblUi()] }),
  ).rejects.toThrow('Register samblUi() once');
});
