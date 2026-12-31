import { spawnSync } from 'node:child_process';
import { copyFile, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { scriptCommand } from './commands.mjs';

const defaultManagerVersions = { npm: '12.2.3', yarn: '4.19.0', bun: '1.5.0' };

export function managerVersion(packageManager, appManifest) {
  if (packageManager === 'pnpm') return appManifest.packageManager;
  const installed = spawnSync(packageManager, ['--version'], {
    encoding: 'utf8',
    timeout: 5000,
  });
  const version = installed.status === 0 ? installed.stdout.trim() : '';
  return `${packageManager}@${/^\d+\.\d+\.\d+$/.test(version) ? version : defaultManagerVersions[packageManager]}`;
}

export function projectName(target) {
  const name = basename(target)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(name)) {
    throw new Error('Choose a project directory with a valid package name.');
  }
  return name;
}

function monorepoManifest(name, appManifest, packageManager, archives) {
  const manifest = {
    name,
    private: true,
    type: 'module',
    packageManager: managerVersion(packageManager, appManifest),
    engines: appManifest.engines,
    workspaces: ['apps/*'],
    scripts: {
      dev: 'turbo run dev --filter=web',
      build: 'turbo run build --filter=web',
      lint: 'turbo run lint --filter=web',
      test: 'turbo run test --filter=web',
      'test:coverage': 'turbo run test:coverage --filter=web',
      'test:e2e': 'turbo run test:e2e --filter=web',
      'test:a11y': 'turbo run test:a11y --filter=web',
      'test:agents': 'node apps/web/scripts/validate-agent-skills.mjs',
      'hooks:install': 'node apps/web/scripts/install-git-hooks.mjs',
      unused: 'turbo run unused --filter=web',
      typecheck: 'turbo run typecheck --filter=web',
      start: 'turbo run start --filter=web',
    },
    devDependencies: {
      '@biomejs/biome': appManifest.devDependencies?.['@biomejs/biome'],
      turbo: '2.11.3',
    },
  };
  if (archives.length) {
    const rootDependencies = Object.fromEntries(
      Object.entries(appManifest.dependencies)
        .filter(([name]) => name.startsWith('@sambl/'))
        .map(([name, value]) => [name, value.replace('file:../../', 'file:')]),
    );
    if (packageManager === 'pnpm') manifest.pnpm = { overrides: rootDependencies };
    else if (packageManager === 'yarn') manifest.resolutions = rootDependencies;
    else if (packageManager === 'bun') manifest.overrides = rootDependencies;
  }
  return manifest;
}

export async function writeMonorepoProject({
  entries,
  destination,
  manifest,
  archives,
  packageManager,
}) {
  const appDirectory = join(destination, 'apps', 'web');
  manifest.name = 'web';
  await writeFile(join(appDirectory, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  const root = monorepoManifest(projectName(destination), manifest, packageManager, archives);
  await writeFile(join(destination, 'package.json'), `${JSON.stringify(root, null, 2)}\n`);
  await writeFile(join(destination, 'pnpm-workspace.yaml'), 'packages:\n  - apps/*\n');
  await copyFile(new URL('./turbo.json', import.meta.url), join(destination, 'turbo.json'));
  await writeFile(
    join(destination, 'README.md'),
    `# Sambl monorepo\n\nThe application is in \`apps/web\`. Run \`${scriptCommand(packageManager, 'dev')}\`, \`${scriptCommand(packageManager, 'lint')}\`, \`${scriptCommand(packageManager, 'test')}\`, \`${scriptCommand(packageManager, 'test:coverage')}\`, \`${scriptCommand(packageManager, 'unused')}\`, \`${scriptCommand(packageManager, 'typecheck')}\`, or \`${scriptCommand(packageManager, 'build')}\` from this directory. For Sambl CLI commands, change to \`apps/web\`. Read \`apps/web/docs/brief.md\` to shape the product, run \`${scriptCommand(packageManager, 'test:e2e')}\` for browser checks, and see the app README for setup and Git hooks. Build the container from this root with \`docker build -t sambl-app .\`.\n`,
  );
  await writeFile(
    join(destination, '.gitignore'),
    'node_modules/\n.turbo/\ncoverage/\nplaywright-report/\ntest-results/\n.env*\n!.env.example\n',
  );
  await writeFile(
    join(destination, 'AGENTS.md'),
    '# Sambl monorepo\n\nThe application is in apps/web. Read apps/web/AGENTS.md and the root convention documents before editing it. Paths in the skills at .agents/skills are relative to apps/web. Run Sambl CLI commands from apps/web and use the root scripts for dev, lint, tests, typecheck, and build. Read apps/web/docs/brief.md and the project-intake skill when defining a new product. The optional Git hooks live at the repository root.\n',
  );
  if (entries.some((entry) => entry.path === 'biome.json')) {
    const appBiome = join(appDirectory, 'biome.json');
    await copyFile(appBiome, join(destination, 'biome.json'));
    await writeFile(appBiome, '{\n  "root": false,\n  "extends": "//"\n}\n');
  }
}
