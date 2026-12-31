import { existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { UiRuntimeConfig } from '../types';
import type { readArguments } from './cli-options';
import { routeEntries } from './next-routes';
import { scanUiUsage } from './scan-usage';
import { createSourceIndex } from './source-index';
import { isSource } from './source-paths';
import { createSourceResolver } from './source-resolver';

type RuntimeOptions = NonNullable<ReturnType<typeof readArguments>['runtime']>;

async function conventionalEntry(root: string) {
  for (const stem of ['src/main', 'main', 'src/index', 'index']) {
    for (const extension of ['tsx', 'ts', 'jsx', 'js', 'mts', 'mjs']) {
      const path = resolve(root, `${stem}.${extension}`);
      if (existsSync(path)) return [path];
    }
  }
  return routeEntries(root);
}

export async function cliUsage(root: string, options: RuntimeOptions, config: UiRuntimeConfig) {
  if (options.scan) return scanUiUsage(resolve(root, options.scan), config);
  if (!options.auto && !options.entries.length) return;
  const output = resolve(root, options.target);
  const entries = options.auto
    ? await conventionalEntry(root)
    : options.entries.map((path) => resolve(root, path));
  for (const path of entries) {
    if (
      path === output ||
      !isSource(path) ||
      !(await stat(path).catch(() => undefined))?.isFile()
    ) {
      throw new Error(`Provide an existing JS/TS source file for --entry: ${path}`);
    }
  }
  const resolver = await createSourceResolver(root);
  const index = await createSourceIndex(root, [output], config, resolver, entries, {
    fallback: options.auto,
  });
  return index.usage();
}
