import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createSourceResolver } from '../internal/source-resolver';

let root: string;
beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'sambl-resolver-')));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

it('follows tsconfig aliases, extension substitutions and linked package exports', async () => {
  await mkdir(join(root, 'src/ui'), { recursive: true });
  await writeFile(
    join(root, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: { paths: { '@/*': ['./src/*'] } },
    }),
  );
  const dependency = join(root, 'node_modules', 'widgets');
  await mkdir(dependency, { recursive: true });
  await writeFile(
    join(dependency, 'package.json'),
    JSON.stringify({
      exports: { './card': { import: './index.js' } },
    }),
  );
  const entry = join(root, 'app.tsx');
  const component = join(root, 'src/ui/index.tsx');
  const card = join(dependency, 'index.js');
  await writeFile(component, '');
  await writeFile(card, '');
  const resolve = await createSourceResolver(root);
  expect(await resolve('@/ui', entry)).toBe(component);
  expect(await resolve('./src/ui/index.js', entry)).toBe(component);
  expect(await resolve('widgets/card', entry)).toBe(card);
  expect(await resolve('node:path', entry)).toBeUndefined();
  expect(await resolve('./missing', entry)).toBeUndefined();
});

it('reads custom configs and discovers files written after the first scan', async () => {
  await writeFile(
    join(root, 'paths.json'),
    JSON.stringify({
      compilerOptions: { paths: { '#page': ['./page'] } },
    }),
  );
  const entry = join(root, 'index.ts');
  const resolve = await createSourceResolver(root, 'paths.json');
  expect(await resolve('./page', entry)).toBeUndefined();
  const page = join(root, 'page.tsx');
  await writeFile(page, '');
  expect(await resolve('#page', entry)).toBe(page);
  expect(await resolve('./page', entry)).toBe(page);
});
