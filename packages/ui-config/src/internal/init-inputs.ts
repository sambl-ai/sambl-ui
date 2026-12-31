import { readFile, stat } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { createDefaultTokenContract, type TokenContractV1 } from '@sambl/token-contract';
import { unzipSync } from 'fflate';
import type { UiComponentConfig, UiConfig } from '../types';
import { isRecord } from './json';
import { discoverInputs } from './project-discovery';

type Source<T> = { value: T; content: string };
type Inputs = { contract: Source<TokenContractV1>; config: Source<UiConfig> };

const limit = 32 * 1024 * 1024;
const contractName = 'source/contract.json';
const configName = 'source/config.json';

async function readInput(path: string, maxSize = limit) {
  const info = await stat(path);
  if (!info.isFile() || info.size > maxSize)
    throw new Error(`Expected a regular file under ${maxSize} bytes at ${path}`);
  return readFile(path);
}

function parse(content: string, path: string) {
  try {
    const value: unknown = JSON.parse(content);
    if (isRecord(value)) return value;
  } catch (error) {
    throw new Error(`Invalid Sambl JSON at ${path}: ${String(error)}`, { cause: error });
  }
  throw new Error(`Expected a Sambl JSON object at ${path}`);
}

function contractInput(content: string, path: string): Inputs['contract'] {
  const value = parse(content, path);
  if (
    value.schemaVersion !== 1 ||
    ![value.core, value.semantic, value.modeCollections, value.components].every(isRecord)
  )
    throw new Error(`Expected a Sambl token contract (schemaVersion 1) at ${path}`);
  // The compiler migrates legacy contracts and validates the selected platform.
  return { content, value: value as TokenContractV1 };
}

const stringValue = (value: unknown) => typeof value === 'string';
const recordOf = (check: (value: unknown) => boolean) => (value: unknown) =>
  isRecord(value) && Object.values(value).every(check);
const strings = recordOf(stringValue);
const stringMaps = recordOf(strings);
const styles = recordOf(isRecord);

const componentFields: Record<keyof UiComponentConfig, (value: unknown) => boolean> = {
  slots: strings,
  layerSelectors: strings,
  propertyMap: stringMaps,
  typography: recordOf((entry) => stringValue(entry) || strings(entry)),
  typographyAxis: stringValue,
  base: styles,
  variants: recordOf(recordOf(styles)),
  defaultVariants: strings,
  stateSelectors: stringMaps,
  stateSelectorsBySlot: recordOf(stringMaps),
};

function isComponent(value: unknown) {
  return (
    isRecord(value) &&
    Object.entries(value).every(
      ([key, entry]) =>
        Object.hasOwn(componentFields, key) &&
        componentFields[key as keyof UiComponentConfig](entry),
    )
  );
}

function configInput(content: string, path: string): Inputs['config'] {
  const value = parse(content, path);
  if (
    !Object.keys(value).every((key) => key === 'components' || key === 'modeSelectors') ||
    ('components' in value && !recordOf(isComponent)(value.components)) ||
    ('modeSelectors' in value && !stringMaps(value.modeSelectors))
  )
    throw new Error(`Expected Sambl UI config overrides (components or modeSelectors) at ${path}`);
  return { content, value };
}

async function archiveInputs(path: string): Promise<Inputs> {
  const seen = new Set<string>();
  let entries = 0;
  // Never materialize archive paths or execute a platform's JavaScript.
  const files = unzipSync(await readInput(path, 2 * limit), {
    filter({ name, originalSize, size }) {
      entries += 1;
      if (entries > 65535) throw new Error('Too many ZIP entries.');
      if (name !== contractName && name !== configName) return false;
      if (seen.has(name) || originalSize > limit || size > limit)
        throw new Error(`Duplicate or oversized Sambl source: ${name}`);
      seen.add(name);
      return true;
    },
  });
  if (!files[contractName] || !files[configName])
    throw new Error(
      `Expected ${contractName} and ${configName}. Use Create config or export a ZIP with --include-sources.`,
    );
  const decode = new TextDecoder('utf-8', { fatal: true });
  return {
    contract: contractInput(decode.decode(files[contractName]), contractName),
    config: configInput(decode.decode(files[configName]), configName),
  };
}

function starter<T>(value: T) {
  return { value, content: `${JSON.stringify(value, null, 2)}\n` };
}

async function pathsFor(root: string, input?: string) {
  if (!input) return discoverInputs(root, undefined, undefined);
  const source = parse((await readInput(input)).toString('utf8'), input);
  const contract = 'schemaVersion' in source;
  const sibling = join(dirname(input), contract ? 'config.json' : 'contract.json');
  if (
    basename(input) === (contract ? 'contract.json' : 'config.json') &&
    (await stat(sibling).catch(() => undefined))?.isFile()
  )
    return contract ? { contract: input, config: sibling } : { config: input, contract: sibling };
  return discoverInputs(root, contract ? input : undefined, contract ? undefined : input);
}

export async function initInputs(root: string, input?: string): Promise<Inputs> {
  if (input && /\.zip$/i.test(input)) return archiveInputs(resolve(root, input));
  const { contract, config } = await pathsFor(root, input && resolve(root, input));
  return {
    contract: contract
      ? contractInput((await readInput(contract)).toString('utf8'), contract)
      : starter(createDefaultTokenContract()),
    config: config ? configInput((await readInput(config)).toString('utf8'), config) : starter({}),
  };
}
