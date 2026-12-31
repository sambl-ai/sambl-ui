import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createDefaultTokenContract } from '@sambl/token-contract';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { compileUiConfig, createUiRuntimeConfig } from '..';
import { createSourceIndex } from '../internal/source-index';
import type { UiRuntimeConfig } from '../types';

const config: UiRuntimeConfig = {
  css: '',
  conditions: {},
  recipeDefinitions: {},
  styleTokens: {},
  typography: {},
  typographyValues: {},
};
const button = "import {Button} from '@sambl/ui'";
const unused = "export * from '@sambl/ui'";
let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'sambl-sources-'));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function put(name: string, source: string) {
  const path = join(root, name);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, source);
  return path;
}

async function resolveId(request: string, importer: string) {
  const target = resolve(dirname(importer), request);
  return existsSync(target) ? target : undefined;
}

it('indexes runtime edges only, prunes cycles and restores a previously missing import', async () => {
  const code = [
    "import type {A} from './docs.ts'",
    "import {type B} from './unused.ts'",
    "export {type C} from './unused.ts'",
    "import('./later.ts')",
    "import './generated.ts'",
    "import './unused.ts?raw'",
    "import('./feature/index.ts')",
  ].join(';\n');
  const entry = await put('main.ts', code);
  const generated = await put('generated.ts', unused);
  await put('docs.ts', unused);
  await put('unused.ts', unused);
  const barrel = await put('feature/index.ts', "export * from './item.ts'");
  const item = await put('feature/item.ts', `require('./index.ts');${button}`);
  const index = await createSourceIndex(root, [generated], config, resolveId, [entry]);
  expect(index.files()).toEqual([entry, barrel, item]);
  expect(index.usage().components).toEqual(['Button']);
  const late = await put('later.ts', "import { Icon } from '@sambl/ui'");
  expect(index.matches(late)).toBe(true);
  await index.update(late, "import { Icon } from '@sambl/ui'");
  expect(index.usage().components).toEqual(['Button', 'Icon']);
  await index.update(entry, '');
  expect(index.files()).toEqual([entry]);
  expect(index.usage().components).toEqual([]);
  await index.update(entry, code);
  await index.update(item, undefined);
  expect(index.usage().components).toEqual(['Icon']);
  await index.update(item, button);
  expect(index.usage().components).toEqual(['Button', 'Icon']);
});

it('re-evaluates glob membership, separating excluded patterns from independent lazy imports', async () => {
  const entry = await put(
    'main.ts',
    [
      "import.meta.glob(['./widgets/*.tsx', '!./widgets/*.stories.tsx'])",
      "import.meta.glob('./docs/*.ts', {query:'?raw'})",
      `import(
        \`./pages/\${page}.tsx\`
      )`,
    ].join(';\n'),
  );
  const page = await put('pages/Home.tsx', button);
  await put('widgets/Other.stories.tsx', unused);
  await put('docs/unused.ts', unused);
  const index = await createSourceIndex(root, [], config, resolveId, [entry]);
  expect(index.files()).toEqual([entry, page]);
  const widget = await put('widgets/New.tsx', "import {Icon} from '@sambl/ui'");
  await index.update(widget, "import {Icon} from '@sambl/ui'");
  expect(index.usage().components).toEqual(['Button', 'Icon']);
  await rm(widget);
  await index.update(widget, undefined);
  expect(index.files()).toEqual([entry, page]);
});

it('opts in to application-wide fallback only without entries and follows explicit story imports', async () => {
  const file = await put('src/orphan.tsx', button);
  const story = await put('src/Foo.stories.tsx', "import {Icon} from '@sambl/ui'");
  for (const other of [
    'src/A.spec.ts',
    'src/B.test.ts',
    'tests/view.ts',
    'docs/story.ts',
    '__tests__/app.ts',
    'stories/page.ts',
    'out/dist.ts',
  ]) {
    await put(other, unused);
  }
  const empty = await createSourceIndex(root, [], config, resolveId, []);
  expect(empty.files()).toEqual([]);
  const fallback = await createSourceIndex(root, [], config, resolveId, [], { fallback: true });
  expect(fallback.files()).toEqual([file]);
  const entry = await put('main.ts', "import './src/Foo.stories.tsx'");
  const index = await createSourceIndex(root, [], config, resolveId, [entry], { fallback: true });
  expect(index.files()).toEqual([entry, story]);
  expect(index.usage().components).toEqual(['Icon']);
});

it('reaches side effects through an empty value re-export but skips type re-exports', async () => {
  const entry = await put(
    'main.ts',
    "export {} from './widget.ts'; export type {} from './skip.ts';",
  );
  const widget = await put('widget.ts', button);
  await put('skip.ts', unused);
  const index = await createSourceIndex(root, [], config, resolveId, [entry]);
  expect(index.files()).toEqual([entry, widget]);
  expect(index.usage().components).toEqual(['Button']);
});

it('follows a compiled MDX import without treating existence guards as dynamic usage', async () => {
  const entry = await put('page.ts', "import './intro.mdx'");
  const page = await put('intro.mdx', '# Hello');
  const full = createUiRuntimeConfig(
    compileUiConfig(createDefaultTokenContract(), {}, { platform: 'web' }),
  );
  const index = await createSourceIndex(root, [], full, resolveId, [entry], {
    markdown: async () => `${button};
      if (!Button) throw Error();
      if (!Button.Root) throw Error();
      export default () => <Button.Root size="400" />;
    `,
  });
  expect(index.files()).toEqual([entry, page]);
  expect(index.usage().sites).toEqual([
    { component: 'Button', part: 'Root', props: { size: ['400'] } },
  ]);
});
