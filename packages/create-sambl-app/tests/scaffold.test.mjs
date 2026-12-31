import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { adaptProjectCommands } from '../src/commands.mjs';
import { scaffold } from '../src/scaffold.mjs';

const root = await mkdtemp(join(tmpdir(), 'sambl-create-test-'));
after(() => rm(root, { recursive: true, force: true }));
const source = join(root, 'template');
await mkdir(join(source, '.agents', 'skills'), { recursive: true });
await writeFile(
  join(source, 'package.json'),
  JSON.stringify({
    name: 'starter',
    packageManager: 'pnpm@10.28.2',
    dependencies: { '@sambl/ui': '0.1.0', '@sambl/token-contract': '0.1.0' },
  }),
);
await writeFile(join(source, '.gitignore'), 'node_modules/\n');
await writeFile(
  join(source, 'biome.json'),
  '{\n  "root": false,\n  "formatter": { "enabled": true }\n}\n',
);
await mkdir(join(source, 'src/app'), { recursive: true });
await writeFile(
  join(source, 'src/app/page.tsx'),
  '<StarterHome packageManager="pnpm" layout="single" />\n',
);
await writeFile(
  join(source, 'README.md'),
  'pnpm install; pnpm dev; pnpm typecheck; pnpm build; pnpm sambl-ui-gen code button; pnpm sambl-ui-config init ./project-contract.json\n',
);

await writeFile(join(source, 'AGENTS.md'), 'Use pnpm sambl-ui-gen and pnpm sambl-ui-config.\n');
await writeFile(
  join(source, '.agents', 'skills', 'SKILL.md'),
  'Run pnpm sambl-ui-gen show button, pnpm sambl-ui-config typegen, pnpm typecheck, pnpm build, and pnpm dev.\n',
);
const expectedSkill = {
  pnpm: 'Run pnpm sambl-ui-gen show button, pnpm sambl-ui-config typegen, pnpm typecheck, pnpm build, and pnpm dev.\n',
  npm: 'Run npx sambl-ui-gen show button, npx sambl-ui-config typegen, npm run typecheck, npm run build, and npm run dev.\n',
  yarn: 'Run yarn sambl-ui-gen show button, yarn sambl-ui-config typegen, yarn typecheck, yarn build, and yarn dev.\n',
  bun: 'Run bun sambl-ui-gen show button, bun sambl-ui-config typegen, bun typecheck, bun run build, and bun dev.\n',
};
const expectedAgent = {
  pnpm: 'Use pnpm sambl-ui-gen and pnpm sambl-ui-config.\n',
  npm: 'Use npx sambl-ui-gen and npx sambl-ui-config.\n',
  yarn: 'Use yarn sambl-ui-gen and yarn sambl-ui-config.\n',
  bun: 'Use bun sambl-ui-gen and bun sambl-ui-config.\n',
};
const files = [
  { path: 'package.json', file: 'package.json' },
  { path: '.gitignore', file: '.gitignore' },
  { path: 'biome.json', file: 'biome.json' },
  { path: 'README.md', file: 'README.md' },
  { path: 'src/app/page.tsx', file: 'src/app/page.tsx' },
  { path: 'AGENTS.md', file: 'AGENTS.md' },
  { path: '.agents/skills/SKILL.md', file: '.agents/skills/SKILL.md' },
];
const packs = join(root, 'packs');
await mkdir(packs);
const archives = ['ui', 'token-contract'].map((name) => ({
  name: `@sambl/${name}`,
  version: '0.1.0',
  file: `sambl-${name}-0.1.0.tgz`,
}));
await writeFile(join(packs, 'manifest.json'), JSON.stringify(archives));
for (const item of archives) await writeFile(join(packs, item.file), 'test archive');

test('uses one manager flag in each project creation command and keeps script suffixes', () => {
  const source =
    '`pnpm create @sambl/sambl-app alpha --package-manager pnpm` and `pnpm create @sambl/sambl-app beta`';
  assert.equal(
    adaptProjectCommands(source, 'bun'),
    '`bunx @sambl/create-sambl-app alpha --package-manager bun` and `bunx @sambl/create-sambl-app --package-manager bun beta`',
  );
  assert.equal(
    adaptProjectCommands(source, 'npm'),
    '`npx @sambl/create-sambl-app alpha --package-manager npm` and `npx @sambl/create-sambl-app --package-manager npm beta`',
  );
  assert.equal(
    adaptProjectCommands(source, 'yarn'),
    '`yarn create @sambl/sambl-app alpha --package-manager yarn` and `yarn create @sambl/sambl-app --package-manager yarn beta`',
  );
  assert.equal(
    adaptProjectCommands('pnpm test && pnpm test:e2e && pnpm hooks:install', 'bun'),
    'bun run test && bun test:e2e && bun hooks:install',
  );
  assert.equal(
    adaptProjectCommands('pnpm test && pnpm test:e2e && pnpm hooks:install', 'npm'),
    'npm test && npm run test:e2e && npm run hooks:install',
  );
});

test('copies dotfiles and only selected local packs for each manager', async () => {
  for (const manager of ['pnpm', 'npm', 'yarn', 'bun']) {
    const target = join(root, `Example-${manager}`);
    await scaffold({ source, target, template: 'next', packageManager: manager, files, packs });
    const manifest = JSON.parse(await readFile(join(target, 'package.json'), 'utf8'));
    assert.equal(manifest.name, `example-${manager}`);
    assert.equal(manifest.dependencies['@sambl/ui'], 'file:vendor/sambl-ui-0.1.0.tgz');
    assert.equal(
      manifest.dependencies['@sambl/token-contract'],
      'file:vendor/sambl-token-contract-0.1.0.tgz',
    );
    const override =
      manager === 'pnpm'
        ? manifest.pnpm.overrides['@sambl/token-contract']
        : manager === 'yarn'
          ? manifest.resolutions['@sambl/token-contract']
          : manifest.overrides['@sambl/token-contract'];
    assert.equal(override, 'file:vendor/sambl-token-contract-0.1.0.tgz');
    const uiOverride =
      manager === 'pnpm'
        ? manifest.pnpm.overrides['@sambl/ui']
        : manager === 'yarn'
          ? manifest.resolutions['@sambl/ui']
          : manifest.overrides['@sambl/ui'];
    assert.equal(uiOverride, manifest.dependencies['@sambl/ui']);
    assert.match(manifest.packageManager, new RegExp(`^${manager}@\\d+\\.\\d+\\.\\d+$`));
    if (manager === 'pnpm') assert.equal(manifest.packageManager, 'pnpm@10.28.2');
    assert.equal(await readFile(join(target, '.gitignore'), 'utf8'), 'node_modules/\n');
    assert.equal(JSON.parse(await readFile(join(target, 'biome.json'), 'utf8')).root, undefined);
    assert.equal(
      await readFile(join(target, 'src/app/page.tsx'), 'utf8'),
      `<StarterHome packageManager="${manager}" layout="single" />\n`,
    );
    const readme = await readFile(join(target, 'README.md'), 'utf8');
    assert.match(readme, new RegExp(`${manager} install`));
    assert.match(readme, new RegExp(`${manager}${manager === 'npm' ? ' run' : ''} dev`));
    if (manager !== 'pnpm') assert.doesNotMatch(readme, /pnpm sambl-ui-gen/);

    assert.equal(await readFile(join(target, 'AGENTS.md'), 'utf8'), expectedAgent[manager]);
    if (manager === 'yarn') {
      assert.equal(
        await readFile(join(target, '.yarnrc.yml'), 'utf8'),
        'nodeLinker: node-modules\n',
      );
    }
    assert.equal(
      await readFile(join(target, '.agents', 'skills', 'SKILL.md'), 'utf8'),
      expectedSkill[manager],
    );
    assert.equal(
      await readFile(join(target, '.claude', 'skills', 'SKILL.md'), 'utf8'),
      expectedSkill[manager],
    );
    assert.equal(await readFile(join(target, 'vendor', archives[0].file), 'utf8'), 'test archive');
  }
});

test('rejects an existing project and unexpected template paths', async () => {
  await assert.rejects(
    scaffold({ source, target: join(root, 'Example-pnpm'), template: 'next', files }),
    /already exists/,
  );
  await assert.rejects(
    scaffold({
      source,
      target: join(root, 'Unsafe'),
      template: 'next',
      files: [...files, { path: '../outside', file: '.gitignore' }],
    }),
    /Invalid template file path/,
  );
  await assert.rejects(
    scaffold({
      source,
      target: join(root, 'Bad-manager'),
      template: 'next',
      packageManager: 'bad',
      files,
    }),
    /Choose --package-manager/,
  );
});

test('registry mode keeps published dependency versions', async () => {
  const target = join(root, 'Registry');
  await scaffold({ source, target, template: 'tanstack', files });
  const manifest = JSON.parse(await readFile(join(target, 'package.json'), 'utf8'));
  assert.equal(manifest.dependencies['@sambl/token-contract'], '0.1.0');
  assert.equal(manifest.pnpm, undefined);
});

for (const template of ['next', 'tanstack']) {
  for (const packageManager of ['pnpm', 'npm', 'yarn', 'bun']) {
    test(`${template} monorepo works with ${packageManager} and root-local packs`, async () => {
      const target = join(root, `Monorepo-${template}-${packageManager}`);
      await scaffold({
        source,
        target,
        template,
        layout: 'monorepo',
        packageManager,
        files,
        packs,
      });
      const [workspace, app, turbo, pnpmWorkspace] = await Promise.all([
        readFile(join(target, 'package.json'), 'utf8').then(JSON.parse),
        readFile(join(target, 'apps/web/package.json'), 'utf8').then(JSON.parse),
        readFile(join(target, 'turbo.json'), 'utf8').then(JSON.parse),
        readFile(join(target, 'pnpm-workspace.yaml'), 'utf8'),
      ]);
      assert.equal(workspace.name, `monorepo-${template}-${packageManager}`);
      assert.deepEqual(workspace.workspaces, ['apps/*']);
      assert.equal(workspace.devDependencies.turbo, '2.11.3');
      assert.match(workspace.scripts.build, /turbo run build --filter=web/);
      assert.equal(turbo.tasks.dev.persistent, true);
      assert.match(pnpmWorkspace, /apps\/\*/);
      assert.equal(app.name, 'web');
      assert.equal(
        await readFile(join(target, 'apps/web/src/app/page.tsx'), 'utf8'),
        `<StarterHome packageManager="${packageManager}" layout="monorepo" />\n`,
      );
      if (packageManager !== 'pnpm') {
        assert.doesNotMatch(
          await readFile(join(target, 'apps/web/README.md'), 'utf8'),
          /pnpm sambl-ui-gen|pnpm sambl-ui-config/,
        );
      }

      assert.equal(
        app.dependencies['@sambl/ui'],
        `file:${packageManager === 'bun' ? '' : '../../'}vendor/sambl-ui-0.1.0.tgz`,
      );
      const overrides =
        packageManager === 'pnpm'
          ? workspace.pnpm.overrides
          : packageManager === 'yarn'
            ? workspace.resolutions
            : packageManager === 'bun'
              ? workspace.overrides
              : undefined;
      if (packageManager === 'npm') assert.equal(workspace.overrides, undefined);
      else assert.equal(overrides['@sambl/ui'], 'file:vendor/sambl-ui-0.1.0.tgz');
      assert.match(workspace.packageManager, new RegExp(`^${packageManager}@\\d+\\.\\d+\\.\\d+$`));
      if (packageManager === 'pnpm') assert.equal(workspace.packageManager, 'pnpm@10.28.2');
      assert.equal(
        await readFile(join(target, 'vendor/sambl-ui-0.1.0.tgz'), 'utf8'),
        'test archive',
      );
      assert.equal(await readFile(join(target, 'apps/web/.gitignore'), 'utf8'), 'node_modules/\n');
      if (packageManager === 'yarn') {
        assert.equal(
          await readFile(join(target, '.yarnrc.yml'), 'utf8'),
          'nodeLinker: node-modules\n',
        );
      }
      if (packageManager === 'bun') {
        assert.equal(
          await readFile(join(target, 'apps/web/vendor/sambl-ui-0.1.0.tgz'), 'utf8'),
          'test archive',
        );
      }
      assert.equal(
        await readFile(join(target, '.agents/skills/SKILL.md'), 'utf8'),
        expectedSkill[packageManager],
      );
      assert.equal(
        await readFile(join(target, '.claude/skills/SKILL.md'), 'utf8'),
        expectedSkill[packageManager],
      );
      assert.equal(
        await readFile(join(target, 'apps/web/AGENTS.md'), 'utf8'),
        expectedAgent[packageManager],
      );
      const readme = await readFile(join(target, 'README.md'), 'utf8');
      const run = packageManager === 'npm' ? ' run' : '';
      assert.match(readme, new RegExp(`${packageManager}${run} dev`));
      assert.match(readme, new RegExp(`${packageManager}${run} typecheck`));
      assert.match(
        readme,
        new RegExp(`${packageManager}${packageManager === 'bun' ? ' run' : run} build`),
      );
      assert.match(await readFile(join(target, 'AGENTS.md'), 'utf8'), /apps\/web/);
    });
  }
}

test('rejects an unknown layout before creating a directory', async () => {
  const target = join(root, 'Unknown-layout');
  await assert.rejects(
    scaffold({ source, target, template: 'next', layout: 'anything', files }),
    /Choose --layout single or monorepo/,
  );
});
