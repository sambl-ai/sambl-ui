import { readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const minimum = 85;
const packages = ['token-contract', 'ui-config', 'icons-generator', 'ui', 'icons'];
const root = fileURLToPath(new URL('../../', import.meta.url));

export function coverageReport(summary, base) {
  const { lines } = summary.total;
  if (
    !Number.isInteger(lines?.total) ||
    lines.total <= 0 ||
    !Number.isInteger(lines.covered) ||
    lines.covered < 0 ||
    lines.covered > lines.total
  ) {
    throw new Error('Missing or invalid line coverage');
  }
  const candidates = Object.entries(summary)
    .filter(([path, entry]) => path !== 'total' && entry.lines.total > entry.lines.covered)
    .map(([path, { lines: file }]) => ({
      path: relative(base, path),
      uncovered: file.total - file.covered,
      untouched: file.covered === 0,
    }))
    .filter(
      ({ path }) =>
        !/^src[/\\]generated[/\\]/.test(path) &&
        !/\.d\.ts$/.test(path) &&
        !/\.types\.ts$/.test(path),
    )
    .sort((a, b) => Number(b.untouched) - Number(a.untouched) || b.uncovered - a.uncovered);
  return {
    passed: lines.covered * 100 >= minimum * lines.total,
    percentage: ((lines.covered * 100) / lines.total).toFixed(2),
    candidates,
  };
}

async function run(review) {
  let belowMinimum = false;
  for (const folder of packages) {
    const base = join(root, 'packages', folder);
    const { name } = JSON.parse(await readFile(join(base, 'package.json'), 'utf8'));
    try {
      const json = await readFile(join(base, 'coverage', 'coverage-summary.json'), 'utf8');
      const { passed, percentage, candidates } = coverageReport(JSON.parse(json), base);
      console.log(`${name}  ${percentage}% lines  ${passed ? 'OK' : 'BELOW MINIMUM'}`);
      if (!passed) belowMinimum = true;
      if (review) {
        for (const candidate of candidates.slice(0, 10)) {
          const state = candidate.untouched ? 'no lines exercised' : 'partial coverage';
          console.log(`  ${candidate.path}  ${candidate.uncovered} uncovered (${state})`);
        }
      }
    } catch (error) {
      console.error(`${name} needs a valid report. Run pnpm ui:coverage. ${error.message}`);
      process.exitCode = 1;
    }
  }
  if (review) {
    console.log(
      'These are coverage gaps. Run pnpm ui:unused for a separate import reachability audit.',
    );
  } else if (belowMinimum) {
    console.error(
      `Each package needs ${minimum}% line coverage. Run pnpm ui:coverage:review to inspect missing tests.`,
    );
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  await run(process.argv.includes('--review'));
