import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDefaultTokenContract } from '@sambl/token-contract';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { compileUiConfig, createUiRuntimeConfig } from '..';
import { openProject } from '../internal/project-session';
import { createRuntime, type SamblUiOptions } from '../vite/internal/runtime';

let root: string;
const resolveId = async () => undefined;

async function useRuntime(options: SamblUiOptions) {
  const project = await openProject(root, options);
  return createRuntime(project.current, options, { root, ignored: [], entries: [] }, resolveId);
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'sambl-vite-runtime-'));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

it('supports an empty app and rescans only the changed source with explicit extras retained', async () => {
  const page = join(root, 'app.tsx');
  await writeFile(page, 'export const app = null;');
  const options = { scan: 'app.tsx', tokens: ['spacing:100'], presets: ['text.300.default'] };
  const runtime = await useRuntime(options);
  const initial = runtime.moduleSource();
  expect(runtime.moduleSource(true)).toContain('import "virtual:sambl-ui-config/styles.css"');
  expect(runtime.moduleSource(true)).toContain('"css":""');
  expect(runtime.cssSource()).toContain('--spacing-core-space-100:');
  expect(initial).toContain('"css":"@layer reset');
  expect(initial).toContain('"recipeDefinitions":{}');
  expect(initial).toContain('text.300.default');
  expect(initial).toContain('"spacing":{"100"');
  expect(await runtime.update(page, "import { Button } from '@sambl/ui';", resolveId)).toBe(true);
  expect(runtime.moduleSource()).toContain('.button__root');
  expect(runtime.cssSource()).toContain('.button__root');
  expect(runtime.moduleSource(true)).not.toContain('@layer recipes.slots');
  expect(await runtime.update(page, "import { Button as Save } from '@sambl/ui';", resolveId)).toBe(
    false,
  );
  expect(await runtime.update(page, undefined, resolveId)).toBe(true);
  expect(runtime.moduleSource()).toBe(initial);
});

it('resolves project files from Vite root and compiles only the chosen mode without src', async () => {
  const contract = createDefaultTokenContract();
  contract.components.items.button.size['900'] = {
    root: { 'min-size': { type: 'number', value: 43 } },
  };
  const config = { modeSelectors: { theme: { dark: '[data-night] &' } } };
  const options = {
    platform: 'apple',
    config: 'override.json',
    contract: 'project.json',
    scan: false,
    components: ['Button'],
  } as const;
  await writeFile(join(root, 'project.json'), JSON.stringify(contract));
  await writeFile(join(root, 'override.json'), JSON.stringify(config));
  const runtime = await useRuntime(options);
  expect((await openProject(root, options)).current.paths.inputs).toEqual([
    join(root, 'project.json'),
    join(root, 'override.json'),
  ]);
  const expected = createUiRuntimeConfig(
    compileUiConfig(contract, config, { platform: 'apple' }),
    options,
  );
  expect(runtime.moduleSource()).toContain(JSON.stringify(expected));
  expect(runtime.moduleSource(true)).toContain('"css":""');
  expect(runtime.cssSource()).toContain('[data-night]');
  expect(runtime.matches(join(root, 'other.tsx'))).toBeFalsy();
  await writeFile(join(root, 'override.json'), '{');
  await expect(useRuntime(options)).rejects.toThrow(/Invalid Sambl JSON.*override.json/);
});

it('fails on an unknown platform instead of falling back to a mixed config', async () => {
  const options = { platform: 'unknown-mode' };
  await expect(useRuntime(options)).rejects.toThrow(/Unknown platform mode/);
});

it('keeps full project types independent from the stylesheet and protects local edits', async () => {
  const options = {
    scan: '.',
    typesOut: 'generated/project.d.ts',
    config: {
      components: {
        'project-note': {
          variants: {
            density: { calm: { root: { padding: '33px' } }, dense: { root: { padding: '4px' } } },
          },
        },
      },
    },
  };
  await writeFile(
    join(root, 'app.tsx'),
    "import { ProjectNote } from '@sambl/ui'; export const note = <ProjectNote density='dense' />",
  );
  const [client] = await Promise.all([useRuntime(options), useRuntime(options)]);
  const target = join(root, options.typesOut);
  const types = await readFile(target, 'utf8');
  expect(types).toContain('"density"?: "calm" | "dense"');
  expect(types).toContain('GeneratedStyleTokens');
  expect(client.cssSource()).toContain('--density_dense');
  expect(client.cssSource()).not.toContain('--density_calm');
  expect(client.moduleSource(true)).not.toContain('GeneratedStyleTokens');
  await expect(openProject(root, { typesOut: 'app.tsx' })).rejects.toThrow('.d.ts');
  await writeFile(target, '// local edits');
  await expect(useRuntime(options)).rejects.toThrow('Refusing to overwrite');
});

it('generates before any module loads, ignores ordinary JSON and recovers after an invalid save', async () => {
  const session = await openProject(root, {});
  const target = join(root, 'sambl.d.ts');
  const initial = await readFile(target, 'utf8');
  expect(initial).toContain('GeneratedStyleTokens');
  const first = session.current;
  const data = join(root, 'data.json');
  await writeFile(data, '{"hello": true}');
  await session.change(data, 'create');
  expect(session.current).toBe(first);
  const contract = createDefaultTokenContract();
  const file = join(root, 'design-system.json');
  contract.components.items.button.size['913'] = {
    root: { 'min-size': { type: 'number', value: 54 } },
  };
  await writeFile(file, JSON.stringify(contract));
  await session.change(file, 'create');
  const custom = await readFile(target, 'utf8');
  expect(custom).toContain('"913"');
  await writeFile(file, '{');
  await expect(session.change(file, 'update')).rejects.toThrow(/Invalid Sambl JSON/);
  expect(await readFile(target, 'utf8')).toBe(custom);
  await rm(file);
  await session.change(file, 'delete');
  expect(await readFile(target, 'utf8')).toBe(initial);
});

it('can disable typegen without disabling runtime selection', async () => {
  const session = await openProject(root, { typesOut: false });
  expect(session.current.paths.typesOut).toBeUndefined();
  await expect(readFile(join(root, 'sambl.d.ts'))).rejects.toMatchObject({ code: 'ENOENT' });
});
