import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative } from 'node:path';

const ignoredFolders = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  'out',
  'output',
  'test-results',
  'storybook-static',
]);

function ignoredEntry(name: string) {
  return name.startsWith('.') || ignoredFolders.has(name);
}

function within(root: string, file: string) {
  const route = relative(root, file);
  return !isAbsolute(route) && !/^\.\.(?:[\\/]|$)/.test(route);
}

function isCandidate(name: string) {
  return (
    /\.json$/i.test(name) &&
    !/^(?:package(?:-lock)?|(?:ts|js)config(?:\.[^.]+)?)\.json$/i.test(name)
  );
}

export function isProjectFile(root: string, file: string, ignored: readonly string[] = []) {
  return (
    within(root, file) &&
    !relative(root, file).split(/[\\/]/).some(ignoredEntry) &&
    !ignored.some((dir) => within(dir, file))
  );
}

const sampleFolders = new Set(['__tests__', '__fixtures__', 'examples', 'fixtures']);

/** Also match new JSON files, before their contents or file names are known to the watcher. */
export function isProjectInput(root: string, file: string, ignored: readonly string[] = []) {
  return (
    isCandidate(basename(file)) &&
    isProjectFile(root, file, ignored) &&
    !relative(root, file)
      .split(/[\\/]/)
      .some((segment) => sampleFolders.has(segment))
  );
}

async function* candidates(
  root: string,
  ignored: readonly string[],
  directory = root,
): AsyncGenerator<string> {
  const entries = await readdir(directory, { withFileTypes: true });
  // Do not infer the current app's design contract from a different workspace package.
  if (root !== directory && entries.some((entry) => entry.name === 'package.json')) return;
  for (const entry of entries) {
    const file = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (isProjectFile(root, file, ignored) && !sampleFolders.has(entry.name))
        yield* candidates(root, ignored, file);
    } else if (entry.isFile() && isProjectInput(root, file, ignored)) yield file;
  }
}

function unique(paths: string[], option: string) {
  if (paths.length > 1) {
    throw new Error(
      `Multiple Sambl ${option} files found. Set ${option} explicitly.\n${paths.sort().join('\n')}`,
    );
  }
  return paths[0];
}

export async function isDirectory(path: string) {
  return (await stat(path).catch(() => undefined))?.isDirectory() ?? false;
}

async function firstFile(paths: string[]) {
  for (const file of paths) {
    if ((await stat(file).catch(() => undefined))?.isFile()) return file;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function looksLikeConfig(value: Record<string, unknown>) {
  if (!Object.keys(value).every((key) => key === 'components' || key === 'modeSelectors'))
    return false;
  if (isRecord(value.modeSelectors)) return true;
  return (
    isRecord(value.components) &&
    Object.values(value.components).some(
      (component) =>
        isRecord(component) &&
        (typeof component.typographyAxis === 'string' ||
          [
            'variants',
            'slots',
            'defaultVariants',
            'stateSelectors',
            'stateSelectorsBySlot',
            'propertyMap',
            'layerSelectors',
            'typography',
            'base',
          ].some((key) => isRecord(component[key]))),
    )
  );
}

// Arbitrary JSON names work without treating unrelated project.json or config.json as Sambl files.
async function inputKind(path: string) {
  const name = basename(path);
  if (name === 'sambl.contract.json') return 'contract';
  if (name === 'sambl.config.json') return 'config';
  const text = await readFile(path, 'utf8');
  if (name === 'config.json' && /^\s*\{\s*\}\s*$/.test(text)) return 'empty';
  if (!text.includes('"components"') && !text.includes('"modeSelectors"')) return;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    // Project roots can also contain unrelated JSON-with-comments files.
    return;
  }
  if (!isRecord(value)) return;
  if (
    'schemaVersion' in value &&
    'core' in value &&
    'semantic' in value &&
    'modeCollections' in value &&
    'components' in value
  )
    return 'contract';
  if (looksLikeConfig(value)) return 'config';
}

export async function discoverInputs(
  root: string,
  contractPath: string | undefined,
  configPath: string | false | undefined,
  ignored: readonly string[] = [],
) {
  const namedContract =
    contractPath ??
    (await firstFile([
      join(root, 'sambl.contract.json'),
      join(root, 'sambl/contract.json'),
      join(root, 'source/contract.json'),
    ]));
  const namedConfig =
    configPath ??
    (await firstFile([join(root, 'sambl.config.json'), join(root, 'sambl/config.json')]));
  const contracts: string[] = [];
  const configs: string[] = [];
  const emptyConfigs = new Set<string>();
  if (!namedContract || namedConfig === undefined) {
    for await (const path of candidates(root, ignored)) {
      const kind = await inputKind(path);
      if (kind === 'contract') contracts.push(path);
      if (kind === 'config') configs.push(path);
      if (kind === 'empty') emptyConfigs.add(path);
    }
  }
  const contract = namedContract ?? unique(contracts, 'contract');
  const sibling = contract && join(dirname(contract), 'config.json');
  const pairedConfig =
    sibling &&
    (emptyConfigs.has(sibling) ||
      configs.includes(sibling) ||
      (contract === join(root, 'source/contract.json') && (await firstFile([sibling]))))
      ? sibling
      : undefined;
  const config = namedConfig ?? pairedConfig ?? unique(configs, 'config');
  return { contract, config: config || undefined };
}
