import { spawnSync } from 'node:child_process';
import { chmod, copyFile, cp, lstat, mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { adaptTemplateContent, isAdaptedTemplateFile } from './commands.mjs';
import { managerVersion, projectName, writeMonorepoProject } from './monorepo.mjs';

const templates = new Set(['tanstack', 'next']);
const managers = new Set(['pnpm', 'npm', 'yarn', 'bun']);
const layouts = new Set(['single', 'monorepo']);
function safeRelative(path) {
  if (
    typeof path !== 'string' ||
    !path ||
    isAbsolute(path) ||
    path.split(/[\\/]/).some((part) => part === '..' || part === '.' || !part) ||
    path.includes('\\') ||
    path.includes('\0')
  ) {
    throw new Error(`Invalid template file path ${path}`);
  }
  return path;
}

function rootOverrides(manager, layout, pins, dependencies) {
  const overrides = { ...pins };
  // npm resolves local tarballs relative to the workspace app itself.
  if (layout === 'single' || manager !== 'npm') {
    for (const [name, value] of Object.entries(dependencies ?? {})) {
      if (name.startsWith('@sambl/') && value.startsWith('file:')) {
        overrides[name] = value.replace('file:../../', 'file:');
      }
    }
  }
  if (!Object.keys(overrides).length) return {};
  if (manager === 'pnpm') return { pnpm: { overrides } };
  if (manager === 'yarn') return { resolutions: overrides };
  return { overrides };
}

function verifyArchives(records, manifest) {
  const names = new Set();
  for (const record of records) {
    if (
      !record ||
      typeof record.name !== 'string' ||
      typeof record.version !== 'string' ||
      typeof record.file !== 'string' ||
      basename(record.file) !== record.file ||
      !/^sambl-[a-z-]+-\d+\.\d+\.\d+\.tgz$/.test(record.file)
    ) {
      throw new Error('Invalid release manifest.');
    }
    if (names.has(record.name)) throw new Error(`Duplicate release package ${record.name}`);
    names.add(record.name);
  }
  for (const [name, version] of Object.entries(manifest.dependencies ?? {})) {
    if (!name.startsWith('@sambl/')) continue;
    if (!records.some((record) => record.name === name && record.version === version)) {
      throw new Error(`Missing release archive for ${name}@${version}`);
    }
  }
}

async function checkedEntries(templateRoot, template, files) {
  const entries =
    files ?? JSON.parse(await readFile(join(templateRoot, template, '_files.json'), 'utf8'));
  if (!Array.isArray(entries) || !entries.length) throw new Error('Empty template manifest.');
  const seen = new Set();
  for (const entry of entries) {
    safeRelative(entry.path);
    safeRelative(entry.file);
    if (seen.has(entry.path)) throw new Error(`Duplicate template file ${entry.path}`);
    seen.add(entry.path);
    const info = await lstat(join(templateRoot, entry.file));
    if (!info.isFile()) throw new Error(`Unsupported template file ${entry.path}`);
  }
  if (!seen.has('package.json')) throw new Error('Template is missing package.json.');
  return entries;
}

async function localArchives(packs, manifest, packageManager, layout) {
  if (!packs) return [];
  const archives = JSON.parse(await readFile(join(resolve(packs), 'manifest.json'), 'utf8'));
  if (!Array.isArray(archives)) throw new Error('Invalid release manifest.');
  verifyArchives(archives, manifest);
  for (const [dependency, version] of Object.entries(manifest.dependencies ?? {})) {
    if (!dependency.startsWith('@sambl/')) continue;
    const record = archives.find((item) => item.name === dependency && item.version === version);
    const prefix = layout === 'monorepo' && packageManager !== 'bun' ? '../../' : '';
    manifest.dependencies[dependency] = `file:${prefix}vendor/${record.file}`;
  }
  return archives;
}

async function checkedDestination(target) {
  const destination = resolve(target);
  if (destination === resolve(sep) || destination === process.cwd()) {
    throw new Error('Choose a new project directory.');
  }
  try {
    await lstat(destination);
    throw new Error(`Project directory already exists: ${destination}`);
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  return destination;
}

export function isRepositoryFile(path) {
  return (
    /^\.(agents|claude|codex|githooks)\//.test(path) ||
    ['.mcp.json', 'CLAUDE.md', 'Dockerfile', '.dockerignore', 'STYLEGUIDE.md'].includes(path) ||
    path.endsWith('CONVENTION.md')
  );
}

async function copyProject(
  templateRoot,
  template,
  entries,
  destination,
  manifest,
  packs,
  archives,
  layout,
  packageManager,
) {
  await mkdir(dirname(destination), { recursive: true });
  await mkdir(destination);
  const appDirectory = layout === 'monorepo' ? join(destination, 'apps', 'web') : destination;
  for (const entry of entries) {
    if (entry.path === 'package.json') continue;
    const output = join(isRepositoryFile(entry.path) ? destination : appDirectory, entry.path);
    await mkdir(dirname(output), { recursive: true });
    if (isAdaptedTemplateFile(entry.path)) {
      const content = await readFile(join(templateRoot, entry.file), 'utf8');
      await writeFile(
        output,
        adaptTemplateContent(entry.path, content, packageManager, layout, template),
      );
    } else {
      await copyFile(join(templateRoot, entry.file), output);
      // Package managers can normalize the packed template blobs to mode 0644.
      if (entry.path === '.githooks/pre-commit' || entry.path === '.githooks/commit-msg') {
        await chmod(output, 0o755);
      }
    }
  }
  if (entries.some((entry) => entry.path.startsWith('.agents/skills/'))) {
    await cp(join(destination, '.agents/skills'), join(destination, '.claude/skills'), {
      recursive: true,
    });
  }
  const { overrides, ...app } = manifest;
  const settings = rootOverrides(packageManager, layout, overrides, app.dependencies);
  if (layout === 'monorepo') {
    await writeMonorepoProject({
      entries,
      destination,
      manifest: app,
      settings,
      packageManager,
    });
  } else {
    const root = { ...app, ...settings };
    await writeFile(join(destination, 'package.json'), `${JSON.stringify(root, null, 2)}\n`);
  }
  if (packageManager === 'yarn') {
    await writeFile(join(destination, '.yarnrc.yml'), 'nodeLinker: node-modules\n');
  }
  if (!packs) return;
  await mkdir(join(destination, 'vendor'));
  for (const record of archives) {
    if (
      !Object.values(manifest.dependencies).some((value) => value.endsWith(`vendor/${record.file}`))
    )
      continue;
    await copyFile(join(resolve(packs), record.file), join(destination, 'vendor', record.file));
    if (layout === 'monorepo' && packageManager === 'bun') {
      await mkdir(join(appDirectory, 'vendor'), { recursive: true });
      await copyFile(join(resolve(packs), record.file), join(appDirectory, 'vendor', record.file));
    }
  }
}

/** Copy a bundled or a repository template described by tracked paths. */
export async function scaffold({
  source,
  target,
  template,
  layout = 'single',
  packageManager = 'pnpm',
  files,
  packs,
  install = false,
}) {
  if (!templates.has(template)) throw new Error('Choose --template next or tanstack.');
  if (!layouts.has(layout)) throw new Error('Choose --layout single or monorepo.');
  if (!managers.has(packageManager)) {
    throw new Error('Choose --package-manager pnpm, npm, yarn or bun.');
  }
  const destination = await checkedDestination(target);
  const templateRoot = resolve(source);
  const entries = await checkedEntries(templateRoot, template, files);
  const definition = entries.find((entry) => entry.path === 'package.json');
  const manifest = JSON.parse(await readFile(join(templateRoot, definition.file), 'utf8'));
  manifest.name = projectName(destination);
  manifest.packageManager = managerVersion(packageManager, manifest);
  const archives = await localArchives(packs, manifest, packageManager, layout);
  await copyProject(
    templateRoot,
    template,
    entries,
    destination,
    manifest,
    packs,
    archives,
    layout,
    packageManager,
  );
  if (install) {
    const result = spawnSync(packageManager, ['install'], { cwd: destination, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`${packageManager} install failed in ${destination}`);
  }
  return { target: destination, template, layout, packageManager, installed: install };
}
