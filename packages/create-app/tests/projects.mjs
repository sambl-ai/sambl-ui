import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: 'inherit' });

export async function forEachProject(
  { packs: directory, manager = 'pnpm', 'cli-archive': cliArchive, template: selectedTemplate },
  check,
) {
  if (selectedTemplate !== undefined && !['next', 'tanstack'].includes(selectedTemplate))
    throw new Error('Choose next or tanstack for --template');
  const packs = directory
    ? resolve(directory)
    : (await import('../../../tooling/scripts/pack-ui.mjs')).destination;
  const root = fileURLToPath(new URL('../', import.meta.url));
  const work = await mkdtemp(join(tmpdir(), 'sambl-projects-'));
  const cli = join(work, 'package/bin/create-app.mjs');

  try {
    const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
    if (!cliArchive) run('pnpm', ['pack', '--pack-destination', work], root);
    run(
      'tar',
      ['-xzf', cliArchive ? resolve(cliArchive) : `sambl-create-app-${version}.tgz`],
      work,
    );
    for (const template of selectedTemplate ? [selectedTemplate] : ['next', 'tanstack']) {
      for (const layout of ['single', 'monorepo']) {
        const project = join(work, `${template}-${layout}`);
        run(process.execPath, [
          cli,
          project,
          '--template',
          template,
          '--layout',
          layout,
          '--package-manager',
          manager,
          '--packs',
          packs,
          '--no-install',
        ]);
        await check({ project, template, layout });
        await rm(project, { recursive: true, force: true });
      }
    }
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
