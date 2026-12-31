import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const manifests = await Promise.all(
  ['next', 'tanstack'].map(async (name) => {
    const file = new URL(`../templates/${name}/package.json`, import.meta.url);
    return JSON.parse(await readFile(file, 'utf8'));
  }),
);
const [next, start] = manifests;

test('the starters use the same shared packages and compatible test runners', () => {
  for (const manifest of manifests) {
    const { devDependencies: dev, dependencies, scripts } = manifest;
    assert.equal(dev.vitest, dev['@vitest/coverage-v8']);
    assert.equal(dev['playwright-core'], dev['@playwright/test']);
    assert.match(dev.vitest, /^5\./);
    assert.equal(scripts['test:coverage'], `${scripts.test} --coverage`);
    for (const name of ['@sambl/icons', 'axios', 'zod', '@tanstack/react-query']) {
      assert.ok(dependencies[name], name);
    }
    assert.ok(!('lucide-react' in dependencies || 'lucide-react' in dev));
    for (const name of Object.keys(dependencies)) {
      assert.ok(!name.includes('devtools'), name);
    }
  }
  for (const group of ['dependencies', 'devDependencies']) {
    for (const [name, version] of Object.entries(next[group])) {
      if (name in start[group]) assert.equal(start[group][name], version, name);
    }
  }
});

test('only the Start app ships a Nitro entry point and TanStack router', () => {
  assert.ok(!next.devDependencies.nitro);
  assert.ok(!next.dependencies['@tanstack/react-router']);
  assert.ok(!start.dependencies.next);
  assert.equal(
    start.dependencies['@tanstack/query-core'],
    start.dependencies['@tanstack/react-query'],
  );
  assert.match(start.devDependencies.nitro, /^~?\d+\.\d+\.\d+$/);
  assert.equal(start.scripts.start, 'node .output/server/index.mjs');
  assert.ok(start.dependencies['@tanstack/react-router']);
});
