import { spawnSync } from 'node:child_process';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const workspace = fileURLToPath(new URL('../../', import.meta.url));
const folders = [
  'token-contract',
  'ui-config',
  'icons-generator',
  'ui',
  'icons',
  'create-sambl-app',
];
const sourceFile = /\.[cm]?[jt]sx?$/;
const testFile = /(?:\/__tests__\/|\.(?:test|spec|check|smoke)\.[cm]?[jt]sx?$)/;

function command(program, args) {
  const result = spawnSync(program, args, {
    cwd: workspace,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) {
    throw new Error(`${program} ${args.join(' ')}: ${result.error?.message ?? result.stderr}`);
  }
  return result.stdout;
}

function trackedFiles(folder) {
  return command('git', ['ls-files', '-z', '--', `packages/${folder}`])
    .split('\0')
    .filter(Boolean);
}

function moduleCandidate(path, prefix, testReachable) {
  return (
    sourceFile.test(path) &&
    !path.endsWith('.d.ts') &&
    !testFile.test(path) &&
    !path.includes('/generated/') &&
    (path.startsWith(`${prefix}src/`) ||
      path.startsWith(`${prefix}scripts/`) ||
      path.startsWith(`${prefix}bin/`)) &&
    !(path.startsWith(`${prefix}scripts/`) && testReachable.has(path))
  );
}

function isLocalDependency(dependency, prefix) {
  return (
    !dependency.coreModule &&
    dependency.resolved?.startsWith(prefix) &&
    dependency.followable &&
    !dependency.matchesDoNotFollow
  );
}

export function auditGraph(modules, roots, files, prefix, testRoots = []) {
  const graph = new Map(
    modules.map((module) => [
      module.source,
      module.dependencies
        .filter((dependency) => isLocalDependency(dependency, prefix))
        .map((dependency) => dependency.resolved),
    ]),
  );
  function traverse(initial) {
    const reachable = new Set();
    const pending = [...initial];
    while (pending.length) {
      const current = pending.pop();
      if (reachable.has(current)) continue;
      reachable.add(current);
      for (const next of graph.get(current) ?? []) pending.push(next);
    }
    return reachable;
  }
  const reachable = traverse(roots);
  const testReachable = traverse(testRoots);
  const unreferenced = files.filter(
    (file) => moduleCandidate(file, prefix, testReachable) && !reachable.has(file),
  );
  const unresolved = modules.flatMap((module) =>
    module.dependencies
      .filter(
        (dependency) =>
          dependency.couldNotResolve &&
          /^\.\.?\//.test(dependency.module) &&
          !testFile.test(module.source),
      )
      .map((dependency) => `${module.source}: ${dependency.module}`),
  );
  return { reachable, unreferenced, unresolved };
}

function readScriptRoots(manifest, prefix, testScripts = false) {
  const roots = [];
  for (const [name, script] of Object.entries(manifest.scripts ?? {})) {
    if (/^(?:pre)?test(?::|$)/.test(name) !== testScripts) continue;
    for (const match of script.matchAll(
      /\bnode\s+((?:\.\/)?(?:scripts|bin)\/[\w./-]+\.[cm]?[jt]sx?)/g,
    )) {
      roots.push(`${prefix}${match[1].replace(/^\.\//, '')}`);
    }
  }
  return roots;
}

export function publicSourceEntries(manifest, entries) {
  const declared = new Set();
  function collect(value) {
    if (typeof value === 'string') {
      if (!value.startsWith('./dist/') || value.includes('*')) return;
      if (value.startsWith('./dist/platforms/')) return;
      const name = value.slice('./dist/'.length).replace(/(?:\.d)?\.[cm]?[jt]s$/, '');
      if (name === 'client' && value.endsWith('.d.ts')) return;
      if (!entries[name]) throw new Error(`${manifest.name} exports ${value} without source entry`);
      declared.add(entries[name]);
    } else if (value && typeof value === 'object') {
      for (const child of Object.values(value)) collect(child);
    }
  }
  collect(manifest.exports);
  collect(manifest.main);
  return [...declared];
}

async function entryRoots(folder, manifest) {
  const prefix = `packages/${folder}/`;
  const config = join(workspace, prefix, 'tsdown.config.ts');
  let entries = {};
  try {
    await stat(config);
    const { default: settings } = await import(pathToFileURL(config).href);
    entries = settings.entry ?? {};
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const roots = Object.values(entries).map((file) => prefix + file);
  publicSourceEntries(manifest, entries);
  for (const bin of Object.values(manifest.bin ?? {})) {
    if (bin.startsWith('./dist/')) {
      const key = bin.slice('./dist/'.length).replace(/\.[cm]?js$/, '');
      if (!entries[key]) throw new Error(`${manifest.name} bin ${bin} has no source entry`);
    } else roots.push(prefix + bin.replace(/^\.\//, ''));
  }
  roots.push(...readScriptRoots(manifest, prefix));
  if (folder === 'ui-config') {
    // The platform catalog is compiled into dist, with this script as its source.
    roots.push(`${prefix}scripts/generate-platforms.mjs`);
  }
  return [...new Set(roots)];
}

async function packageAudit(folder) {
  const prefix = `packages/${folder}/`;
  const base = join(workspace, prefix);
  const manifest = JSON.parse(await readFile(join(base, 'package.json'), 'utf8'));
  const files = trackedFiles(folder);
  const templateAssets = files.filter((file) => file.startsWith(`${prefix}templates/`)).length;
  if (
    folder === 'create-sambl-app' &&
    (!templateAssets || !manifest.files?.includes('packed-templates'))
  ) {
    throw new Error('create-sambl-app must package its tracked template assets');
  }
  const roots = await entryRoots(folder, manifest);
  const testRoots = readScriptRoots(manifest, prefix, true);
  const missing = roots.filter((root) => !files.includes(root) && !root.includes('/generated/'));
  if (missing.length)
    throw new Error(`${manifest.name} missing declared entry: ${missing.join(', ')}`);
  const existing = [];
  for (const location of ['src', 'scripts', 'bin']) {
    try {
      await readdir(join(base, location));
      existing.push(prefix + location);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  const result = command('pnpm', [
    'exec',
    'depcruise',
    '-c',
    'tooling/dependency-cruiser.config.mjs',
    '-T',
    'json',
    '-I',
    `^${prefix}`,
    ...existing,
  ]);
  const modules = JSON.parse(result).modules;
  const audit = auditGraph(modules, roots, files, prefix, testRoots);
  const includedModules = new Set(modules.map((module) => module.source));
  return {
    name: manifest.name,
    roots,
    modules: modules.length,
    reachable: [...audit.reachable].filter((file) => includedModules.has(file)).length,
    unreferenced: audit.unreferenced,
    unresolved: audit.unresolved,
    generated: roots.filter((root) => root.includes('/generated/')),
    templateAssets,
  };
}

async function main() {
  const results = [];
  for (const folder of folders) {
    const result = await packageAudit(folder);
    results.push(result);
    console.log(
      `${result.name}: ${result.reachable} reachable modules from ${result.roots.length} entries`,
    );
    if (result.templateAssets) {
      console.log(`  ${result.templateAssets} tracked template assets copied by prepack`);
    }
    for (const path of result.unreferenced)
      console.log(`  REVIEW ${relative(`packages/${folder}`, path)}`);
    for (const path of result.unresolved) console.log(`  UNRESOLVED ${path}`);
    if (result.generated.length) {
      console.log(`  Generated entries: ${result.generated.join(', ')}`);
    }
  }
  console.log(
    'Review candidates before removal. Test imports, generated modules, external consumers and computed paths can hide use.',
  );
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(results));
  }
  if (results.some((result) => result.unresolved.length)) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
