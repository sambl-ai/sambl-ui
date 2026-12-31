#!/usr/bin/env node
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createDefaultTokenContract, type TokenContractV1 } from '@sambl/token-contract';
import {
  compileUiConfig,
  compileUiConfigPlatforms,
  createUiConfigPlatformsArchive,
  createUiRuntimeConfig,
} from './index';
import { help, initArguments, readArguments, typegenArguments } from './internal/cli-options';
import { prepareInit } from './internal/init';
import { compileProject, resolveProject, writeProjectTypes } from './internal/project';
import { runtimeTypes } from './internal/runtime-types';
import { runtimeUsage } from './internal/runtime-usage';
import {
  prepareRuntimeModule,
  writePreparedFiles,
  writeUiConfigDirectory,
} from './internal/write-output';
import type { UiConfig, UiConfigCompilation, UiRecipeIncludes } from './types';

const readConfig = async (input: string | undefined): Promise<UiConfig> => {
  if (!input) return {};
  const source = input.trim().startsWith('{') ? input : await readFile(resolve(input), 'utf8');
  return JSON.parse(source) as UiConfig;
};

type RuntimeOptions = NonNullable<ReturnType<typeof readArguments>['runtime']>;

async function renderRuntime(
  result: UiConfigCompilation,
  options: RuntimeOptions,
  custom: boolean,
) {
  const full = createUiRuntimeConfig(result);
  const { target, check } = options;
  const usage = await (await import('./internal/cli-usage')).cliUsage(process.cwd(), options, full);
  const recipes: UiRecipeIncludes | undefined = options.recipes
    ? JSON.parse(options.recipes)
    : undefined;
  const selected = runtimeUsage({ ...options, recipes }, usage);
  const { components, tokens, presets } = selected;
  if (!components.length && !tokens.length && !presets.length && !Object.keys(recipes ?? {}).length)
    throw new Error(
      'No UI usage found. Check --entry or --scan or specify --components, --recipes, --tokens or --presets.',
    );
  const runtime = createUiRuntimeConfig(result, selected);
  const config = options.css ? { ...runtime, css: '' } : runtime;
  // Keep project-specific TypeScript completions without importing compiler code in the client.
  const ts = target.endsWith('.ts');
  const types = ts && custom ? runtimeTypes(result) : '';
  const source = `${types}export const config = ${JSON.stringify(config)}${ts ? ' as const' : ''};\nexport default config;\n`;
  const files = await prepareRuntimeModule(
    resolve(target),
    source,
    check,
    options.css ? { path: resolve(options.css), source: runtime.css } : undefined,
  );
  const summary = {
    target,
    components,
    recipes: Object.keys(config.recipeDefinitions),
    tokens,
    presets,
    bytes: Buffer.byteLength(JSON.stringify(config)),
    cssBytes: Buffer.byteLength(runtime.css),
  };
  return { files, summary };
}

async function initialize(argv: string[]) {
  const args = initArguments(argv);
  const project = await prepareInit(process.cwd(), args);
  for (const issue of project.compiled.diagnostics) {
    process.stderr.write(`${issue.severity}: ${issue.path}: ${issue.message}\n`);
  }
  const runtime = args.runtime && (await renderRuntime(project.compiled, args.runtime, true));
  await project.write(runtime?.files);
  process.stdout.write(`${JSON.stringify({ ...project.summary, runtime: runtime?.summary })}\n`);
}

async function selectProject(
  args: { contract?: string; config?: string; platform?: string },
  typesOut?: string | false,
) {
  const options = {
    contract: args.contract,
    config: args.config?.trim().startsWith('{') ? await readConfig(args.config) : args.config,
    platform: args.platform,
    typesOut,
  };
  const paths = await resolveProject(process.cwd(), options);
  const compiled = await compileProject(paths, options);
  for (const issue of compiled.diagnostics) {
    process.stderr.write(`${issue.severity}: ${issue.path}: ${issue.message}\n`);
  }
  return { paths, compiled };
}

async function generateTypes(argv: string[]) {
  const args = typegenArguments(argv);
  const { paths, compiled } = await selectProject(args, args.out);
  await writeProjectTypes(paths, compiled, args.check);
  process.stdout.write(
    `${JSON.stringify({ target: paths.typesOut, platform: compiled.metadata.platform?.mode, contract: paths.contract, config: paths.config, checked: args.check })}\n`,
  );
}

const run = async (): Promise<void> => {
  if (process.argv.slice(2).some((arg) => arg === '--help' || arg === '-h')) {
    process.stdout.write(help);
    return;
  }
  if (process.argv[2] === 'init') return initialize(process.argv.slice(3));
  if (process.argv[2] === 'typegen') return generateTypes(process.argv.slice(3));
  const args = readArguments(process.argv.slice(2));
  if (args.runtime) {
    const { paths, compiled } = await selectProject(args, false);
    const runtime = await renderRuntime(
      compiled,
      args.runtime,
      Boolean(paths.contract || paths.config || args.config),
    );
    await writePreparedFiles(runtime.files);
    process.stdout.write(`${JSON.stringify(runtime.summary)}\n`);
    return;
  }
  const contract = args.contract
    ? (JSON.parse(await readFile(resolve(args.contract), 'utf8')) as TokenContractV1)
    : createDefaultTokenContract();
  const config = await readConfig(args.config);
  const platform = args.platform;
  const result =
    args.out || args.platform ? compileUiConfig(contract, config, { platform }) : undefined;
  const platforms = args.zip
    ? args.platform && result
      ? { [args.platform]: result }
      : compileUiConfigPlatforms(contract, config)
    : undefined;
  const compilations = new Set([...(result ? [result] : []), ...Object.values(platforms ?? {})]);
  for (const compilation of compilations) {
    for (const diagnostic of compilation.diagnostics) {
      process.stderr.write(`${diagnostic.severity}: ${diagnostic.path}: ${diagnostic.message}\n`);
    }
  }
  if (
    [...compilations].some((compilation) =>
      compilation.diagnostics.some((issue) => issue.severity === 'error'),
    )
  ) {
    throw new Error('UI configuration compilation failed');
  }
  if (args.out && result) {
    await writeUiConfigDirectory(resolve(args.out), result.files);
  }
  if (args.zip && platforms) {
    const destination = resolve(args.zip);
    await mkdir(dirname(destination), { recursive: true });
    await writeFile(
      destination,
      createUiConfigPlatformsArchive(platforms, { includeSources: args.includeSources }),
    );
  }
  const files = result
    ? Object.keys(result.files).length
    : Object.values(platforms ?? {}).reduce(
        (count, compilation) => count + Object.keys(compilation.files).length,
        0,
      );
  process.stdout.write(`Generated ${files} files.\n`);
};

void run().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
