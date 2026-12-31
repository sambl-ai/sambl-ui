import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createDefaultTokenContract, type TokenContractV1 } from '@sambl/token-contract';
import { compileUiConfig, type UiConfig, type UiConfigCompilation } from '../index';
import { runtimePlatform } from './platform-selection';
import { discoverInputs, isDirectory } from './project-discovery';
import { runtimeTypes } from './runtime-types';
import { writeRuntimeModule } from './write-output';

export { isProjectInput } from './project-discovery';

export type ProjectOptions = {
  contract?: string;
  config?: UiConfig | string;
  platform?: string;
  typesOut?: string | false;
  ignored?: readonly string[];
};

export type ProjectPaths = {
  contract?: string;
  config?: string;
  typesOut?: string;
  inputs: string[];
};

export async function defaultTypes(root: string) {
  for (const dir of ['src', 'app']) {
    if (await isDirectory(join(root, dir))) return join(root, dir, 'sambl.d.ts');
  }
  return join(root, 'sambl.d.ts');
}

function configSource(root: string, config: ProjectOptions['config']) {
  if (config === undefined) return undefined;
  // Inline overrides take precedence and disable config file discovery.
  return typeof config === 'string' ? resolve(root, config) : false;
}

export async function resolveProject(
  root: string,
  options: ProjectOptions = {},
): Promise<ProjectPaths> {
  const projectRoot = resolve(root);
  const target = options.typesOut ?? (await defaultTypes(projectRoot));
  if (target !== false && !target.endsWith('.d.ts'))
    throw new Error('Choose a .d.ts file for typesOut.');
  const { contract, config } = await discoverInputs(
    projectRoot,
    options.contract === undefined ? undefined : resolve(projectRoot, options.contract),
    configSource(projectRoot, options.config),
    options.ignored,
  );
  const inputs = [contract, config].filter((file): file is string => Boolean(file));
  return {
    contract,
    config,
    typesOut: target === false ? undefined : resolve(projectRoot, target),
    inputs,
  };
}

async function readJson<T>(path: string): Promise<T> {
  const text = await readFile(path, 'utf8');
  try {
    return JSON.parse(text) as T;
  } catch (error) {
    throw new Error(`Invalid Sambl JSON at ${path}: ${String(error)}`, { cause: error });
  }
}

export async function compileProject(paths: ProjectPaths, options: ProjectOptions = {}) {
  const contract = paths.contract
    ? await readJson<TokenContractV1>(paths.contract)
    : createDefaultTokenContract();
  const overrides = paths.config
    ? await readJson<UiConfig>(paths.config)
    : typeof options.config === 'object'
      ? options.config
      : {};
  return compileProjectInputs(contract, overrides, options.platform);
}

export function compileProjectInputs(
  contract: TokenContractV1,
  overrides: UiConfig,
  mode?: string,
) {
  const platform = runtimePlatform(contract, mode);
  const compiled = compileUiConfig(contract, overrides, { platform });
  const errors = compiled.diagnostics.filter((issue) => issue.severity === 'error');
  if (errors.length)
    throw new Error(errors.map((issue) => `${issue.path}: ${issue.message}`).join('\n'));
  return compiled;
}

/** Write every available option, irrespective of the cases discovered in the application's JSX. */
export function projectTypes(compiled: UiConfigCompilation) {
  return `/// <reference types="@sambl/ui-config/vite/client" />\n${runtimeTypes(compiled)}`;
}

export async function writeProjectTypes(
  paths: ProjectPaths,
  compiled: UiConfigCompilation,
  check = false,
) {
  if (!paths.typesOut) return;
  await writeRuntimeModule(paths.typesOut, projectTypes(compiled), check);
}
