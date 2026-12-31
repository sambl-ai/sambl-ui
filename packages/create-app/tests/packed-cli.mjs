import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { access, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { adaptTemplateContent, isAdaptedTemplateFile } from '../src/commands.mjs';
import { isRepositoryFile } from '../src/scaffold.mjs';

const packageRoot = fileURLToPath(new URL('../', import.meta.url));
const { values } = parseArgs({ options: { packs: { type: 'string' } } });
assert(
  values.packs === undefined || isAbsolute(values.packs),
  '--packs must be an absolute directory',
);
const temporary = await mkdtemp(join(tmpdir(), 'sambl-create-pack-'));
const unpacked = join(temporary, 'unpacked');

function run(command, args, cwd = temporary) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8' });
  assert.equal(
    result.status,
    0,
    `${command} ${args.join(' ')}\n${result.stdout}\n${result.stderr}`,
  );
  return result.stdout;
}

try {
  const packageManifest = JSON.parse(await readFile(join(packageRoot, 'package.json'), 'utf8'));
  const archive = join(
    values.packs ?? temporary,
    `sambl-create-app-${packageManifest.version}.tgz`,
  );
  if (values.packs) await access(archive);
  else run('pnpm', ['pack', '--pack-destination', temporary], packageRoot);
  await mkdir(unpacked);
  run('tar', ['-xzf', archive, '-C', unpacked, '--strip-components=1']);
  const root = JSON.parse(await readFile(join(unpacked, 'package.json'), 'utf8'));
  assert.equal(root.name, '@sambl/create-app');
  assert.equal(root.version, packageManifest.version);
  assert.equal(root.bin['create-app'], './bin/create-app.mjs');
  const cli = join(unpacked, 'bin', 'create-app.mjs');
  assert.match(run('node', [cli, '--help']), /--package-manager/);
  assert.match(run('node', [cli, '--help']), /--layout <single\|monorepo>/);
  assert.match(run('node', [cli, '--help']), /pnpm create @sambl\/app/);

  const shared = await Promise.all(
    ['next', 'tanstack'].map(async (template) => {
      const entries = JSON.parse(
        await readFile(join(unpacked, 'packed-templates', template, '_files.json'), 'utf8'),
      );
      assert.equal(
        entries.some((item) => item.path.startsWith('.claude/skills/')),
        false,
      );
      return entries.find((item) => item.path === 'src/components/starter-home/starter-home.tsx')
        .file;
    }),
  );
  assert.equal(shared[0], shared[1], 'Both framework manifests must use one packed welcome page');
  const manifest = [];
  for (const folder of ['ui', 'token-contract', 'ui-config', 'icons']) {
    const { version } = JSON.parse(
      await readFile(join(packageRoot, '..', folder, 'package.json'), 'utf8'),
    );
    const record = { name: `@sambl/${folder}`, version, file: `sambl-${folder}-${version}.tgz` };
    manifest.push(record);
    await writeFile(join(temporary, record.file), record.name);
  }
  await writeFile(join(temporary, 'manifest.json'), JSON.stringify(manifest));

  for (const template of ['next', 'tanstack']) {
    for (const layout of ['single', 'monorepo']) {
      const target = join(temporary, `${template}-${layout}`);
      run('node', [
        cli,
        target,
        '--template',
        template,
        '--layout',
        layout,
        '--packs',
        temporary,
        '--no-install',
      ]);
      const root = JSON.parse(await readFile(join(target, 'package.json'), 'utf8'));
      const appRoot = layout === 'monorepo' ? join(target, 'apps/web') : target;
      const app = JSON.parse(await readFile(join(appRoot, 'package.json'), 'utf8'));
      if (process.platform !== 'win32') {
        for (const hook of ['commit-msg', 'pre-commit']) {
          const file = join(target, '.githooks', hook);
          assert.ok((await stat(file)).mode & 0o100, `${file} must be executable after unpacking`);
        }
      }
      assert.equal(root.name, `${template}-${layout}`);
      assert.equal(root.pnpm.overrides.seroval, template === 'tanstack' ? '1.9.12' : undefined);
      assert.equal(app.overrides, undefined);
      assert.equal(app.name, layout === 'monorepo' ? 'web' : `${template}-${layout}`);
      for (const { name, file } of manifest) {
        assert.equal(
          app.dependencies[name],
          `file:${layout === 'monorepo' ? '../../' : ''}vendor/${file}`,
        );
        assert.equal(root.pnpm.overrides[name], `file:vendor/${file}`);
        assert.equal(await readFile(join(target, 'vendor', file), 'utf8'), name);
      }
      const files = JSON.parse(
        await readFile(join(unpacked, 'packed-templates', template, '_files.json'), 'utf8'),
      );
      for (const path of ['.gitignore', 'public/favicon.ico', 'public/favicon.svg']) {
        assert(
          files.some((item) => item.path === path),
          path,
        );
      }
      for (const item of files) {
        if (item.path === 'package.json') continue;
        const rootFile = isRepositoryFile(item.path);
        const [copied, blob] = await Promise.all([
          readFile(join(rootFile ? target : appRoot, item.path)),
          readFile(join(unpacked, 'packed-templates', item.file)),
        ]);
        if (layout === 'monorepo' && item.path === 'Dockerfile') {
          assert.match(copied.toString('utf8'), /apps\/web/);
        } else if (layout === 'monorepo' && item.path === 'biome.json') {
          assert.equal(JSON.parse(copied).extends, '//');
        } else if (isAdaptedTemplateFile(item.path)) {
          assert.equal(
            copied.toString('utf8'),
            adaptTemplateContent(item.path, blob.toString('utf8'), 'pnpm', layout, template),
          );
        } else {
          assert(copied.equals(blob), item.path);
        }
      }
      run('node', [join(appRoot, 'scripts/validate-agent-skills.mjs')], target);
      const biome = JSON.parse(await readFile(join(appRoot, 'biome.json'), 'utf8'));
      assert.equal(biome.root, layout === 'monorepo' ? false : undefined);
      if (layout === 'monorepo') {
        const rootBiome = JSON.parse(await readFile(join(target, 'biome.json'), 'utf8'));
        assert.equal(rootBiome.root, undefined);
        assert.equal(root.scripts['test:coverage'], 'turbo run test:coverage --filter=web');
      }
      const routePath = template === 'next' ? 'src/app/page.tsx' : 'src/routes/index.tsx';
      const homePath = 'src/components/starter-home/starter-home.tsx';
      const [route, home] = await Promise.all([
        readFile(join(appRoot, routePath), 'utf8'),
        readFile(join(appRoot, homePath), 'utf8'),
      ]);
      assert.match(route, /StarterHome/);
      assert.match(route, new RegExp(`packageManager="pnpm" layout="${layout}"`));
      assert.match(home, /Start building with/);
      assert.match(home, /sambl-ui-gen code button/);
      assert.doesNotMatch(home, /Books finished/);
      assert(files.some((item) => item.path.endsWith('starter.css')));
      assert(files.some((item) => item.path.endsWith('starter-sections.css')));
      if (layout === 'monorepo') {
        assert.equal(root.devDependencies.turbo, '2.11.3');
        assert.match(await readFile(join(target, '.gitignore'), 'utf8'), /node_modules/);
        assert.match(await readFile(join(target, 'pnpm-workspace.yaml'), 'utf8'), /apps\/\*/);
        assert.match(await readFile(join(target, 'AGENTS.md'), 'utf8'), /apps\/web/);
        if (template === 'next') {
          assert.match(await readFile(join(target, '.mcp.json'), 'utf8'), /next-devtools/);
        }
        await assert.rejects(stat(join(appRoot, '.agents')), { code: 'ENOENT' });
        await assert.rejects(stat(join(appRoot, '.claude')), { code: 'ENOENT' });
      }
    }
  }
  for (const template of ['next', 'tanstack']) {
    for (const layout of ['single', 'monorepo']) {
      for (const packageManager of ['pnpm', 'npm', 'yarn', 'bun']) {
        const target = join(temporary, `${template}-${layout}-${packageManager}`);
        run('node', [
          cli,
          target,
          '--template',
          template,
          '--layout',
          layout,
          '--package-manager',
          packageManager,
          '--no-install',
        ]);
        const appRoot = layout === 'monorepo' ? join(target, 'apps/web') : target;
        const root = JSON.parse(await readFile(join(target, 'package.json'), 'utf8'));
        const pins =
          packageManager === 'pnpm'
            ? root.pnpm?.overrides
            : packageManager === 'yarn'
              ? root.resolutions
              : root.overrides;
        assert.equal(pins?.seroval, template === 'tanstack' ? '1.9.12' : undefined);
        const app =
          layout === 'monorepo'
            ? JSON.parse(await readFile(join(appRoot, 'package.json'), 'utf8'))
            : root;
        if (layout === 'monorepo') assert.equal(app.overrides, undefined);
        for (const { name, version } of manifest)
          assert.equal(app.dependencies[name], version, name);
        const routePath = template === 'next' ? 'src/app/page.tsx' : 'src/routes/index.tsx';
        const route = await readFile(join(appRoot, routePath), 'utf8');
        const readme = await readFile(join(appRoot, 'README.md'), 'utf8');
        assert.match(route, new RegExp(`packageManager="${packageManager}" layout="${layout}"`));
        if (packageManager !== 'pnpm') {
          assert.doesNotMatch(readme, /pnpm sambl-ui-gen|pnpm sambl-ui-config|pnpm typecheck/);
        }
        run('node', [join(appRoot, 'scripts/validate-agent-skills.mjs')], target);
        const skill = await readFile(join(target, '.agents/skills/sambl-ui-gen/SKILL.md'), 'utf8');
        const runner = packageManager === 'npm' ? 'npx' : packageManager;
        assert.ok(skill.includes(`${runner} sambl-ui-gen code link --input router=${template}`));
      }
    }
  }
  run('node', [
    cli,
    join(temporary, 'No-Pack'),
    '--template',
    'next',
    '--layout',
    'monorepo',
    '--no-install',
  ]);
  console.log('Packed create-app copies both complete templates in either layout without Git.');
} finally {
  await rm(temporary, { recursive: true, force: true });
}
