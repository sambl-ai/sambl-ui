import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const configRoot = join(root, '../ui-config');
const contractRoot = join(root, '../token-contract');
const { values } = parseArgs({ options: { packs: { type: 'string' } } });
assert(
  values.packs === undefined || isAbsolute(values.packs),
  '--packs must be an absolute directory',
);
const temporary = await mkdtemp(join(tmpdir(), 'sambl-ui-consumer-'));

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed:\n${result.stdout}\n${result.stderr}`);
  }
}

async function unpack(packageRoot, destination, packs) {
  const { name, version } = JSON.parse(await readFile(join(packageRoot, 'package.json'), 'utf8'));
  const archive = join(packs, `${name.slice(1).replace('/', '-')}-${version}.tgz`);
  if (values.packs) await access(archive);
  else run('pnpm', ['pack', '--pack-destination', packs], packageRoot);
  await mkdir(destination, { recursive: true });
  run('tar', ['-xzf', archive, '--strip-components=1', '-C', destination], temporary);
}

async function linkDependency(name, owner = root) {
  const destination = join(temporary, 'node_modules', name);
  await mkdir(dirname(destination), { recursive: true });
  await symlink(await realpath(join(owner, 'node_modules', name)), destination, 'dir');
}

try {
  const packs = values.packs ?? join(temporary, 'packs');
  const modules = join(temporary, 'node_modules');
  if (!values.packs) await mkdir(packs);
  await unpack(root, join(modules, '@sambl/ui'), packs);
  await unpack(configRoot, join(modules, '@sambl/ui-config'), packs);
  if (values.packs) await unpack(contractRoot, join(modules, '@sambl/token-contract'), packs);
  for (const dependency of ['react', 'react-dom', '@ark-ui/react', '@types/react']) {
    await linkDependency(dependency);
  }
  await linkDependency('vite', configRoot);
  const compiler = join(modules, '@sambl/ui-config');
  const { dependencies } = JSON.parse(await readFile(join(compiler, 'package.json'), 'utf8'));
  for (const name of Object.keys(dependencies)) {
    if (values.packs && name === '@sambl/token-contract') continue;
    await linkDependency(name, configRoot);
  }
  const manifest = JSON.parse(await readFile(join(modules, '@sambl/ui/dist/ui-code-api.json')));
  const packedPackage = JSON.parse(await readFile(join(modules, '@sambl/ui/package.json')));
  assert.deepEqual(manifest.package, {
    name: packedPackage.name,
    version: packedPackage.version,
  });
  assert.deepEqual(manifest.components.board.parts, ['Root', 'Items']);
  assert.deepEqual(manifest.components.tappable.parts, []);
  assert.equal(
    await readFile(join(modules, '@sambl/ui/LICENSE'), 'utf8'),
    await readFile(join(root, '../../LICENSE'), 'utf8'),
  );

  await writeFile(
    join(temporary, 'vite.config.ts'),
    `import { defineConfig } from 'vite';
import { samblUi } from '@sambl/ui-config/vite';
export default defineConfig({ plugins: [samblUi()] });`,
  );
  await writeFile(
    join(temporary, 'page.tsx'),
    `import type { UiRuntimeConfig } from '@sambl/ui-config';
import generated from 'virtual:sambl-ui-config';
export const autoConfig: UiRuntimeConfig = generated;
// @ts-expect-error A virtual config keeps the public runtime type.
generated.missingProperty;
import { Board, Button, Chips, createSamblElement, Input, List, SamblProvider, SemanticText, Tappable, Typography } from '@sambl/ui';
// @ts-expect-error Typography is a direct component.
type RemovedTypographyRoot = typeof Typography.Root;
import { uiCodeApiManifest } from '@sambl/ui/ui-code-api';
import config from '@sambl/ui-config/web';
import selected from './selected';
export const Selected = () => <SamblProvider config={selected}><Button.Root>Confirm</Button.Root></SamblProvider>;

type RemovedNames = Extract<keyof typeof import('@sambl/ui'),'Chip'|'FieldWrapper'|'MaskedField'|'TextField'|'TextareaField'|'PhoneField'|'PasswordField'|'SearchField'|'AccordionButton'|'Breadcrumb'|'InputAddonStart'|'InputAddonEnd'|'ListItem'|'ProgressBar'|'SelectCustomItem'|'SelectItem'|'Tab'|'TabBarGroup'|'TabBarItem'|'TooltipContent'>;
type NoRemovedExports<T extends never> = T;
export type CheckRemoved = NoRemovedExports<RemovedNames>;
type InvalidIntent<T> = 'group' extends T ? 'unexpected' : never;
export type CheckIntent = NoRemovedExports<InvalidIntent<React.ComponentProps<typeof Chips.Root>['intent']> | InvalidIntent<React.ComponentProps<typeof Chips.Item>['intent']>>;
const boardName: string = uiCodeApiManifest.components.board.exportName;
const Card = createSamblElement(Board.Root, { padding: '12px' });
const Action = createSamblElement(Tappable, { padding: '8px' });

export function Page() {
  return <SamblProvider config={config}>
    <Card as="section" aria-label="Sign in">
      <Typography preset="compact.300.default">Welcome back to {boardName}</Typography>
      <SemanticText>Sign in to continue</SemanticText>
      <Board.Items>
        <Chips.Root intent="neutral"><Chips.Item value="home" intent="brand" backgroundColor="colors.background.absinthe-high">Home</Chips.Item></Chips.Root>
        <List.Root><List.Item size="500"><List.Item.Title>Amount</List.Item.Title></List.Item></List.Root><Input.Root size="600" aria-label="Amount" inputMode="decimal">
          <Input.AddonStart>$</Input.AddonStart>
          <Input.AddonEnd>USD</Input.AddonEnd>
        </Input.Root>
        <Button.Root variant="primary" intent="brand" loading={false} disabled={false} onClick={() => undefined}>Continue</Button.Root>
        <Action asChild><a href="/help">Help</a></Action>
      </Board.Items>
    </Card>
  </SamblProvider>;
}
`,
  );
  const cli = join(compiler, 'dist/cli.js');
  run(process.execPath, [cli, 'typegen'], temporary);
  run(process.execPath, [cli, 'typegen', '--check'], temporary);
  const select = [cli, '--scan', 'page.tsx', '--runtime-out'];
  run(process.execPath, [...select, 'selected.ts'], temporary);
  run(process.execPath, [...select, 'selected.mjs'], temporary);
  await writeFile(
    join(temporary, 'tsconfig.json'),
    `${JSON.stringify({
      compilerOptions: {
        strict: true,
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'Bundler',
        jsx: 'react-jsx',
        skipLibCheck: true,
        noEmit: true,
        types: [],
      },
      include: ['page.tsx', 'vite.config.ts', 'sambl.d.ts'],
    })}\n`,
  );
  run(join(root, 'node_modules/.bin/tsc'), ['-p', join(temporary, 'tsconfig.json')], temporary);

  await writeFile(
    join(temporary, 'render.mjs'),
    `import React from 'react';
import { renderToString } from 'react-dom/server';
import { Board, Button, Input, SamblProvider, Tappable } from '@sambl/ui';
import { uiCodeApiManifest } from '@sambl/ui/ui-code-api';
import config from '@sambl/ui-config/web';
const ui=await import('@sambl/ui');
for(const family of Object.values(uiCodeApiManifest.components)) {
  const value=ui[family.exportName];
  for(const part of family.parts) {
    const member=part.split('.').reduce((owner,key)=>owner?.[key],value);
    if(!member)throw new Error('Unknown public part '+family.exportName+'.'+part);
    for(const child of Object.keys(member).filter(name=>/^[A-Z]/.test(name))){
      if(!family.parts.includes(part+'.'+child)) throw new Error('Missing nested public part '+family.exportName+'.'+part+'.'+child);
    }
  }
}
for(const key of ["Chip","PhoneField","PasswordField","SearchField","AccordionButton","Breadcrumb","InputAddonStart","InputAddonEnd","ListItem","ProgressBar","SelectCustomItem","SelectItem","Tab","TabBarGroup","TabBarItem","TooltipContent"])if(key in ui)throw new Error('Removed export: '+key);
for(const key of ["chip","field-wrapper","masked-field","text-field","textarea-field","phone-field","password-field","search-field","accordion-button","breadcrumb","input-addon-start","input-addon-end","list-item","progress-bar","select-custom-item","select-item","tab","tab-bar-group","tab-bar-item","tooltip-content"]) {
  try {import.meta.resolve('@sambl/ui/'+key);throw new Error('Removed subpath: '+key)}catch(error){if(error.code!=='ERR_PACKAGE_PATH_NOT_EXPORTED')throw error}
}
if (uiCodeApiManifest.components.input.parts.at(0) !== 'Root') throw new Error('Invalid API manifest');
const {default: selected} = await import('./selected.mjs');
if (selected.css.includes('.accordion__') || !selected.css.includes('.chip__') ||
    !selected.typography['compact.300.default'] || !selected.styleTokens.colors['colors.background.absinthe-high'])
  throw new Error('The selected config must match the application imports and literal style props');
for (const active of [config, selected]) {
const markup = renderToString(React.createElement(SamblProvider, { config:active },
  React.createElement(Board.Root, { as: 'section' },
    React.createElement(Board.Items, null,
      React.createElement(Button.Root, { variant: 'primary', intent: 'brand' }, 'Continue'),
      React.createElement(Tappable, { asChild: true }, React.createElement('a', { href: '/help' }, 'Help')),
      React.createElement(Input.Root, { 'aria-label': 'Amount' })))));
if (!markup.includes('data-sambl-root="board"') || !markup.includes('aria-label="Amount"')) {
  throw new Error('Packed UI package did not render the composed page');
}
}
`,
  );
  run(process.execPath, [join(temporary, 'render.mjs')], temporary);
  process.stdout.write('Packed @sambl/ui consumer typecheck and SSR composition passed.\n');
} finally {
  await rm(temporary, { recursive: true, force: true });
}
