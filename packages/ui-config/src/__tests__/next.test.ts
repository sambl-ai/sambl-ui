import { mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createDefaultTokenContract } from '@sambl/token-contract';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { routeEntries } from '../internal/next-routes';
import { withSamblUi } from '../next';
import { stopWatching } from '../next/internal/watch';

let root: string;
const source = (size: string) => `import { Button } from '@sambl/ui';
export default () => <Button.Root size="${size}"><Button.Label>Go</Button.Label></Button.Root>;`;
const unused = "import { Slider } from '@sambl/ui'; export default () => <Slider.Root/>;";
const read = (name: string) => readFile(join(root, name), 'utf8');

async function put(name: string, body: string) {
  const target = join(root, name);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, body);
}

beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'sambl-next-')));
});
afterEach(async () => {
  await stopWatching(root);
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await rm(root, { recursive: true, force: true });
});

it('follows only Next route imports through aliases, lazy imports and reexports', async () => {
  await put(
    'tsconfig.json',
    JSON.stringify({ compilerOptions: { paths: { '@/*': ['./src/*'] } } }),
  );
  await put('src/app/layout.tsx', "import cfg from '../sambl-config'; export default cfg;");
  await put('src/app/(account)/[slug]/page.tsx', "export default () => import('@/ui');");
  await put('src/ui/index.ts', "export { default as Save } from './save';");
  await put('src/ui/save.tsx', source('700'));
  for (const name of [
    'app/orphan.tsx',
    'app/_private/page.tsx',
    'ui/save.stories.tsx',
    'ui/save.test.tsx',
    'docs/usage.tsx',
  ]) {
    await put(`src/${name}`, unused);
  }
  const settings = { reactStrictMode: true };
  const load = withSamblUi(settings, { root });
  expect(await load('phase-production-build', {})).toBe(settings);
  const generated = await read('src/sambl-config.ts');
  expect(generated).toContain('.button__root--size_700');
  expect(generated).not.toContain('.button__root--size_400');
  expect(generated).not.toContain('.slider__');
  expect(await read('src/sambl.d.ts')).toContain('GeneratedStyleTokens');
  const file = join(root, 'src/sambl-config.ts');
  const previous = (await stat(file)).mtimeMs;
  await load('phase-production-build', {});
  expect((await stat(file)).mtimeMs).toBe(previous);
  await put('src/sambl-config.ts', 'export default {};');
  await expect(load('phase-production-build', {})).rejects.toThrow('Refusing to overwrite');
  expect(await read('src/sambl-config.ts')).toBe('export default {};');
});

it('supports Pages Router, compound page extensions, custom tsconfig and explicit output paths', async () => {
  await put('pages/_app.page.tsx', "import 'shared';");
  await put('pages/api/report.page.tsx', unused);
  await put('pages/report.stories.tsx', unused);
  await put('src/pages/ignored.page.tsx', unused);
  await put('pages/report.tsx', unused);
  await put('paths.json', JSON.stringify({ compilerOptions: { paths: { shared: ['./shared'] } } }));
  await put('shared.tsx', source('400'));
  const config = { pageExtensions: ['page.tsx'], typescript: { tsconfigPath: 'paths.json' } };
  const load = withSamblUi(
    async (phase, context: { path: string }) => ({
      ...config,
      phase,
      path: context.path,
    }),
    { root, runtimeOut: 'generated/runtime.ts', typesOut: false },
  );
  expect(await routeEntries(root, config.pageExtensions)).toEqual([
    join(root, 'pages/_app.page.tsx'),
  ]);
  const next = await load('phase-production-build', { path: '/x' });
  expect(next.path).toBe('/x');
  expect(next.phase).toBe('phase-production-build');
  const generated = await read('generated/runtime.ts');
  expect(generated).toContain('.button__root--size_400');
  expect(generated).not.toContain('.slider__');
  await expect(read('src/sambl.d.ts')).rejects.toMatchObject({ code: 'ENOENT' });
});

it('serves a production build without a contract or write access to the project', async () => {
  const load = withSamblUi({}, { root, contract: 'missing.json', runtimeOut: 'bad.d.ts' });
  expect(await load('phase-production-server', {})).toEqual({});
  await expect(load('phase-production-build', {})).rejects.toThrow('runtimeOut');
  await expect(read('sambl.d.ts')).rejects.toMatchObject({ code: 'ENOENT' });
});

it('watches source and route changes plus contract and config updates in dev', async () => {
  // File event APIs are restricted on some CI runners. Watch the same real files by polling.
  vi.stubEnv('CHOKIDAR_USEPOLLING', 'true');
  vi.stubEnv('CHOKIDAR_INTERVAL', '35');
  await put('app/page.tsx', source('700'));
  const load = withSamblUi({}, { root });
  const runtime = 'app/sambl-config.ts';
  const expectGenerated = (part: string) =>
    vi.waitFor(
      async () => {
        expect(await read(runtime)).toContain(part);
      },
      { timeout: 5000 },
    );
  await load('phase-development-server', {});
  await expectGenerated('.button__root--size_700');
  await put('app/page.tsx', source('400'));
  await expectGenerated('.button__root--size_400');
  expect(await read(runtime)).not.toContain('.button__root--size_700');
  await put('app/volume/page.tsx', unused);
  await expectGenerated('.slider__');
  await rm(join(root, 'app/volume/page.tsx'));
  await vi.waitFor(async () => expect(await read(runtime)).not.toContain('.slider__'), {
    timeout: 5000,
  });
  const contract = createDefaultTokenContract();
  contract.components.items.button.size['913'] = {
    root: { 'min-size': { type: 'number', value: 54 } },
  };
  await put('sambl.contract.json', JSON.stringify(contract));
  await vi.waitFor(async () => expect(await read('app/sambl.d.ts')).toContain('"913"'), {
    timeout: 5000,
  });
  await put(
    'sambl.config.json',
    JSON.stringify({ modeSelectors: { theme: { dark: '[data-night] &' } } }),
  );
  await expectGenerated('[data-night]');
  await load('phase-production-server', {});
  await put('app/page.tsx', source('700'));
  expect(await read(runtime)).not.toContain('.button__root--size_700');
}, 25000);

it('tracks edits in imported workspace files and explicitly selected hidden inputs', async () => {
  vi.stubEnv('CHOKIDAR_USEPOLLING', 'true');
  vi.stubEnv('CHOKIDAR_INTERVAL', '35');
  const app = join(root, 'site');
  await put('site/app/page.tsx', "export {default} from '../../shared';");
  await put('site/.theme/overrides.json', '{}');
  await put('shared.tsx', source('400'));
  const load = withSamblUi({}, { root: app, config: '.theme/overrides.json' });
  try {
    await load('phase-development-server', {});
    await put('shared.tsx', source('700'));
    await vi.waitFor(
      async () =>
        expect(await read('site/app/sambl-config.ts')).toContain('.button__root--size_700'),
      { timeout: 3500 },
    );
    await put(
      'site/.theme/overrides.json',
      JSON.stringify({ modeSelectors: { theme: { dark: '[data-dim] &' } } }),
    );
    await vi.waitFor(
      async () => expect(await read('site/app/sambl-config.ts')).toContain('[data-dim]'),
      { timeout: 3500 },
    );
  } finally {
    await stopWatching(app);
  }
}, 12000);

it('selects configured MDX routes, warns without a compiler and honors explicit includes', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const extensions = ['tsx', 'mdx', 'md'];
  await put('app/guide/page.mdx', '# Hello');
  await put('app/guide/Unused.mdx', '# Unused');
  await put('app/_draft/page.mdx', '# Unpublished');
  await put('pages/help.md', '# Intro');
  expect(await routeEntries(root)).toEqual([]);
  expect(await routeEntries(root, extensions)).toEqual([
    join(root, 'app/guide/page.mdx'),
    join(root, 'pages/help.md'),
  ]);
  await withSamblUi({ pageExtensions: extensions }, { root, components: ['Button'] })(
    'phase-production-build',
    {},
  );
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('@mdx-js/mdx'));
  expect(await read('app/sambl-config.ts')).toContain('.button__root');
});
