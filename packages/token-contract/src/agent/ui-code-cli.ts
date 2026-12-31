#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createDefaultTokenContract } from '../defaults';
import { invalidChipAxes } from '../internal/chip-axes';
import { runUiCode, type UiCodeRequest } from '../ui-code';
import { migrateReferenceCategories } from './ui-code-categories';
import {
  type CliOptions,
  help,
  InvalidContractError,
  isApiManifest,
  isReferenceSnapshot,
  parseArgs,
  parseContract,
} from './ui-code-cli-parsing';
import { createUiCodeReferenceSnapshot, type UiCodeReferenceSnapshot } from './ui-code-reference';
import { runProjectCli } from './ui-project-cli';

const readJson = async (path: string): Promise<unknown> =>
  JSON.parse(await readFile(resolve(path), 'utf8')) as unknown;

const readOptionalJson = async (path: string): Promise<unknown> => {
  try {
    return await readJson(path);
  } catch (error: unknown) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') {
      return undefined;
    }
    throw error;
  }
};

const installedUiManifest = async (): Promise<unknown> => {
  const specifier = '@sambl/ui/ui-code-api';
  try {
    // A pnpm consumer may keep @sambl/ui outside this CLI's dependency tree.
    const project = createRequire(resolve('package.json'));
    const module = (await import(pathToFileURL(project.resolve(specifier)).href)) as {
      uiCodeApiManifest?: unknown;
    };
    return module.uiCodeApiManifest;
  } catch (error: unknown) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error.code === 'ERR_MODULE_NOT_FOUND' || error.code === 'MODULE_NOT_FOUND')
    )
      return undefined;
    throw error;
  }
};

const loadReference = async (options: CliOptions): Promise<UiCodeReferenceSnapshot> => {
  const localManifest = fileURLToPath(new URL('../../ui/dist/ui-code-api.json', import.meta.url));
  const manifestValue = options.apiManifest
    ? await readJson(options.apiManifest)
    : ((await readOptionalJson(localManifest)) ?? (await installedUiManifest()));
  const manifest = isApiManifest(manifestValue) ? manifestValue : undefined;
  if (manifestValue !== undefined && !manifest) {
    throw new Error('Invalid API manifest: expected schemaVersion 1 and components object.');
  }
  if (options.reference) {
    const reference = await readJson(options.reference);
    if (!isReferenceSnapshot(reference)) {
      throw new Error('Invalid UI code reference: expected sambl-ui-code-reference v1.');
    }
    if (
      manifest?.package?.version &&
      reference.publicApi?.package?.version &&
      manifest.package.version !== reference.publicApi.package.version
    ) {
      throw new Error(
        `UI_VERSION_MISMATCH: reference targets @sambl/ui ${reference.publicApi.package.version}, installed API manifest is ${manifest.package.version}.`,
      );
    }
    for (const row of reference.components) {
      const issue = invalidChipAxes(row);
      if (issue) throw new InvalidContractError(issue, `${row.section}.${row.name}`);
    }
    return migrateReferenceCategories(manifest ? { ...reference, publicApi: manifest } : reference);
  }
  const contract = options.contract
    ? parseContract(
        await readJson(options.contract).catch((error: unknown) => {
          throw new InvalidContractError(
            error instanceof SyntaxError
              ? 'Malformed JSON in --contract.'
              : 'Could not read --contract. Check the file path and permissions.',
          );
        }),
      )
    : createDefaultTokenContract();
  return createUiCodeReferenceSnapshot(contract, manifest);
};

const output = (value: unknown, json: boolean): void => {
  if (json || typeof value !== 'string') {
    process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
  } else {
    process.stdout.write(`${value}\n`);
  }
};

const readOptions = (): CliOptions | undefined => {
  const args = process.argv.slice(2);
  try {
    return parseArgs(args);
  } catch (error) {
    if (!args.includes('--json')) throw error;
    const action = args[0] === 'list' ? 'search' : args[0] === 'show' ? 'context' : args[0];
    output(
      {
        schemaVersion: 1,
        action,
        ok: false,
        diagnostics: [
          {
            code: 'INVALID_ARGUMENT',
            message: error instanceof Error ? error.message : String(error),
          },
        ],
      },
      true,
    );
    process.exitCode = 1;
    return;
  }
};
const run = async (): Promise<void> => {
  if (process.argv[2] === 'project') return runProjectCli(process.argv.slice(3));
  const options = readOptions();
  if (!options) return;
  if (options.command === 'help') {
    output(help, false);
    return;
  }
  const action =
    options.command === 'list'
      ? 'search'
      : options.command === 'show'
        ? 'context'
        : options.command;
  const snapshot = await loadReference(options).catch((error: unknown) => {
    if (!(error instanceof InvalidContractError) || !options.json) throw error;
    output(
      {
        schemaVersion: 1,
        action,
        ok: false,
        diagnostics: [{ code: 'INVALID_CONTRACT', path: error.path, message: error.message }],
      },
      true,
    );
    process.exitCode = 1;
    return undefined;
  });
  if (!snapshot) return;
  if (options.command === 'export') {
    const serialized = `${JSON.stringify(snapshot, null, 2)}\n`;
    if (options.out) await writeFile(resolve(options.out), serialized);
    else process.stdout.write(serialized);
    return;
  }
  const request: UiCodeRequest = {
    schemaVersion: 1,
    action: options.command === 'list' ? 'search' : options.command === 'show' ? 'context' : 'code',
    component: options.name,
    query: options.query,
    section: options.section,
    uiVersion: options.uiVersion,
    selection: {
      size: options.size,
      dimensions: options.dimensions,
      parts: options.parts,
      inputs: options.inputs,
      props: options.props,
      partProps: options.partProps,
    },
  };
  const result = runUiCode(request, snapshot);
  if (!result.ok) {
    if (options.json) {
      output(result, true);
      process.exitCode = 1;
      return;
    }
    throw new Error(result.diagnostics.map(({ message }) => message).join('\n'));
  }
  if (options.json) {
    output(result, true);
    return;
  }
  if (request.action === 'code') {
    const generated = result.data as { code: string };
    output(generated.code, false);
  } else {
    output(result.data, false);
  }
  for (const diagnostic of result.diagnostics) {
    process.stderr.write(`warning: ${diagnostic.message}\n`);
  }
};

void run().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
