import { parseArgs } from 'node:util';
import { forEachProject, run } from './projects.mjs';

const { values } = parseArgs({
  options: {
    'cli-archive': { type: 'string' },
    packs: { type: 'string' },
    e2e: { type: 'boolean' },
    template: { type: 'string' },
  },
});

await forEachProject(values, ({ project }) => {
  run('pnpm', ['install', '--no-frozen-lockfile'], project);
  for (const script of ['test:coverage', 'test:agents', 'lint', 'typecheck', 'unused']) {
    run('pnpm', ['run', script], project);
  }
  // Playwright starts its own production build.
  run('pnpm', ['run', values.e2e ? 'test:e2e' : 'build'], project);
});
