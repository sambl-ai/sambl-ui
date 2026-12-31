import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { coverageReport } from './ui-coverage.mjs';

function report(covered, total = 100) {
  return coverageReport({ total: { lines: { covered, total } } }, '/pkg');
}

test('every package must independently reach 85 percent without rounding up', () => {
  assert.equal(report(100).passed, true);
  assert.equal(report(85).passed, true);
  assert.equal(report(84999, 100000).passed, false);
  assert.equal(report(84).passed, false);
});

test('absent or empty reports cannot pass', () => {
  assert.throws(() => report(0, 0), /invalid line coverage/);
  assert.throws(() => report(undefined), /invalid line coverage/);
});

test('the review lists untouched modules before partial ones, excluding fully covered files', () => {
  const summary = {
    total: { lines: { covered: 99, total: 145 } },
    '/pkg/src/partial.ts': { lines: { covered: 89, total: 130 } },
    '/pkg/src/exercised.ts': { lines: { covered: 10, total: 10 } },
    '/pkg/src/untouched.ts': { lines: { covered: 0, total: 5 } },
  };
  assert.deepEqual(coverageReport(summary, '/pkg').candidates, [
    { path: 'src/untouched.ts', uncovered: 5, untouched: true },
    { path: 'src/partial.ts', uncovered: 41, untouched: false },
  ]);
});

test('the review keeps CLI gaps and omits generated artifacts and type declarations', () => {
  const summary = {
    total: { lines: { covered: 1, total: 21 } },
    '/pkg/src/cli.ts': { lines: { covered: 0, total: 10 } },
    '/pkg/src/generated/nested/data.ts': { lines: { covered: 0, total: 5 } },
    '/pkg/src/components/button.types.ts': { lines: { covered: 0, total: 3 } },
    '/pkg/src/assets.d.ts': { lines: { covered: 0, total: 2 } },
    '/pkg/src/index.ts': { lines: { covered: 1, total: 1 } },
  };
  assert.deepEqual(coverageReport(summary, '/pkg').candidates, [
    { path: 'src/cli.ts', uncovered: 10, untouched: true },
  ]);
});
