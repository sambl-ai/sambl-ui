import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDefaultTokenContract } from '@sambl/token-contract';
import { afterEach, expect, it } from 'vitest';
import { readArguments } from '../internal/cli-options';
import { writeRuntimeModule } from '../internal/write-output';

const cli = fileURLToPath(new URL('../../dist/cli.js', import.meta.url));
const paths: string[] = [];
async function temp() {
  const dir = await mkdtemp(join(tmpdir(), 'sambl-runtime-'));
  paths.push(dir);
  return dir;
}
afterEach(async () => {
  await Promise.all(paths.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

function generate(cwd: string, ...args: string[]) {
  return JSON.parse(
    execFileSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8', stdio: 'pipe' }),
  );
}

it('scans app imports, includes explicit extras and detects stale results without overwriting', async () => {
  const dir = await temp();
  const args = [
    '--scan',
    '.',
    '--components',
    'Field',
    '--tokens',
    'spacing:100',
    '--presets',
    'text.300.default',
    '--runtime-out',
    'sambl-config.ts',
  ];
  const entry = join(dir, 'page.tsx');
  const target = join(dir, 'sambl-config.ts');
  await writeFile(
    entry,
    `import { Button as Save, SamblProvider } from '@sambl/ui';
  import config from './sambl-config';
  export const page=<SamblProvider config={config}><Save.Root color="colors.content.neutral-primary">Save</Save.Root></SamblProvider>;`,
  );
  const result = generate(dir, ...args);
  expect(result).toMatchObject({
    components: ['Button', 'Field'],
    recipes: ['button', 'loader', 'shared-field-shell'],
    tokens: ['colors:colors.content.neutral-primary', 'spacing:100'],
    presets: ['text.300.default'],
  });
  const source = await readFile(target, 'utf8');
  expect(source).not.toContain('import ');
  expect(source).not.toContain('accordion__');
  expect(source).toContain('sambl-type-text-300-default');
  expect(generate(dir, ...args, '--check')).toEqual(result);
  await writeFile(entry, "import { Chips } from '@sambl/ui';");
  expect(() => generate(dir, ...args, '--check')).toThrow('Stale runtime config');
  expect(await readFile(target, 'utf8')).toBe(source);
  expect(generate(dir, ...args).recipes).toEqual(['chip', 'chips', 'shared-field-shell']);
}, 30000);

it('uses the project contract and chosen platform for a standalone JS module', async () => {
  const dir = await temp();
  const contract = createDefaultTokenContract();
  contract.components.items.button.size['900'] = {
    root: { 'min-size': { type: 'number', value: 43 } },
  };
  await writeFile(join(dir, 'project.json'), JSON.stringify(contract));
  const args = [
    '--contract',
    'project.json',
    '--platform',
    'apple',
    '--components',
    'Button',
    '--runtime-out',
    'config.mjs',
  ];
  expect(generate(dir, ...args).recipes).toEqual(['button', 'loader']);
  const output = execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `import config,{config as named} from './config.mjs';
    console.log(JSON.stringify([config===named,config.platform.mode,config.recipeDefinitions.button.variantMap.size]));`,
    ],
    { cwd: dir, encoding: 'utf8' },
  );
  expect(JSON.parse(output)).toEqual([true, 'apple', expect.arrayContaining(['900'])]);
  generate(
    dir,
    '--contract',
    'project.json',
    '--components',
    'Button',
    '--runtime-out',
    'default.mjs',
  );
  const web = await readFile(join(dir, 'default.mjs'), 'utf8');
  expect(web).toContain('"platform":{"collection":"platform","mode":"web"}');
  expect(web).not.toContain('data-platform');
}, 15000);

it('protects the output file before initial generation and after edits', async () => {
  const path = join(await temp(), 'config.ts');
  await expect(writeRuntimeModule(path, 'first', true)).rejects.toThrow('Stale');
  await writeRuntimeModule(path, 'first', false);
  await writeRuntimeModule(path, 'second', false);
  for (const text of [`${await readFile(path, 'utf8')} // edited`, 'user data']) {
    await writeFile(path, text);
    await expect(writeRuntimeModule(path, 'other', false)).rejects.toThrow('Refusing to overwrite');
    expect(await readFile(path, 'utf8')).toBe(text);
  }
});

it.each([
  ['--scan', 'src', '--out', 'full'],
  ['--components', 'Button', '--runtime-out', 'config.ts', '--zip', 'out.zip'],
  ['--runtime-out', 'config.ts'],
  ['--runtime-out', 'file.d.ts', '--scan', 'src'],
  ['--components', 'Button,', '--runtime-out', 'config.ts'],
  ['--check', '--contract', 'tokens.json', '--out', 'full'],
])('rejects invalid output flags starting with %s', (...args) => {
  expect(() => readArguments(args)).toThrow();
});

it('shares per-site pruning with the CLI and protects both outputs when CSS is separate', async () => {
  const dir = await temp();
  const page = join(dir, 'page.tsx');
  const module = join(dir, 'ui.ts');
  const sheet = join(dir, 'theme.css');
  const config = {
    components: {
      'project-note': {
        variants: {
          density: { wide: { root: { padding: '42px' } }, narrow: { root: { padding: '3px' } } },
        },
        defaultVariants: { density: 'wide' },
      },
    },
  };
  const args = [
    '--scan',
    page,
    '--runtime-out',
    module,
    '--css-out',
    sheet,
    '--config',
    JSON.stringify(config),
    '--recipes',
    JSON.stringify({
      Button: { include: [{ size: '400', variant: 'secondary', intent: 'neutral' }] },
    }),
  ];
  await writeFile(
    page,
    `import { Button, ProjectNote } from '@sambl/ui';
    export const page = <><Button.Root/><ProjectNote.Root density="narrow"/></>;`,
  );
  const result = generate(dir, ...args);
  expect(result.recipes).toEqual(['button', 'loader', 'project-note']);
  const source = await readFile(module, 'utf8');
  const css = await readFile(sheet, 'utf8');
  expect(source).toContain('"density"?: "narrow" | "wide"');
  expect(source).toContain('"staticSlots"');
  expect(source).toContain('"css":""');
  expect(source).not.toContain('.button__root');
  expect(css).toContain('.button__root--size_700');
  expect(css).toContain('.button__root--size_400');
  expect(css).not.toContain('.button__root--size_600');
  expect(css).toContain('.project-note__root--density_narrow');
  expect(css).not.toContain('.project-note__root--density_wide');
  expect(generate(dir, ...args, '--check')).toEqual(result);
  await writeFile(sheet, `${css}/* custom */`);
  await writeFile(
    page,
    "import { Button } from '@sambl/ui'; export const page=<Button.Root size='200' />;",
  );
  expect(() => generate(dir, ...args)).toThrow('Refusing to overwrite');
  expect(await readFile(module, 'utf8')).toEqual(source);
  await writeFile(sheet, css);
  const changed = generate(dir, ...args);
  expect(changed.cssBytes).not.toBe(result.cssBytes);
  expect(await readFile(sheet, 'utf8')).toContain('.button__root--size_200');
  await writeFile(sheet, '');
  expect(() => generate(dir, ...args, '--check')).toThrow('Stale runtime config');
}, 30000);
