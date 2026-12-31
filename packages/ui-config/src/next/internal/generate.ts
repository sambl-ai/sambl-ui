import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createUiRuntimeConfig, type UiRuntimeUsage } from '../../index';
import { type NextSettings, routeEntries } from '../../internal/next-routes';
import type { ProjectOptions } from '../../internal/project';
import { isDirectory } from '../../internal/project-discovery';
import { openProject } from '../../internal/project-session';
import { runtimeUsage } from '../../internal/runtime-usage';
import { createSourceIndex } from '../../internal/source-index';
import { isMarkdown, isSource } from '../../internal/source-paths';
import { createSourceResolver } from '../../internal/source-resolver';
import { writeRuntimeModule } from '../../internal/write-output';

import { mdxReader } from './mdx';

export type SamblNextOptions = Omit<ProjectOptions, 'ignored'> &
  Partial<Omit<UiRuntimeUsage, 'sites'>> & {
    /** Next application directory. Defaults to the current working directory. */
    root?: string;
    /** Generated .ts module, relative to root. Defaults to sambl-config.ts in src, app or root. */
    runtimeOut?: string;
  };

async function outputPath(root: string, override?: string) {
  if (override !== undefined) {
    if (!override.endsWith('.ts') || override.endsWith('.d.ts')) {
      throw new Error('Choose a .ts module for runtimeOut.');
    }
    return resolve(root, override);
  }
  for (const directory of ['src', 'app']) {
    if (await isDirectory(join(root, directory))) return join(root, directory, 'sambl-config.ts');
  }
  return join(root, 'sambl-config.ts');
}

/** Generate a real TS module so both webpack and Turbopack can handle imports and HMR. */
export async function prepareNext(root: string, settings: NextSettings, options: SamblNextOptions) {
  const output = await outputPath(root, options.runtimeOut);
  const ignored = [output, resolve(root, settings.distDir ?? '.next'), join(root, 'public')];
  const session = await openProject(root, { ...options, ignored });
  const tsconfig = settings.typescript?.tsconfigPath;
  const aliases = (tsconfig ? [tsconfig] : ['tsconfig.json', 'jsconfig.json']).map((path) =>
    resolve(root, path),
  );

  async function collect() {
    const resolver = await createSourceResolver(root, tsconfig);
    const entries = await routeEntries(root, settings.pageExtensions);
    const full = createUiRuntimeConfig(session.current.compiled);
    return createSourceIndex(
      root,
      ignored,
      full,
      resolver,
      entries.filter((path) => path !== output),
      { markdown: mdxReader(root) },
    );
  }

  let index = await collect();
  async function publish() {
    const usage = runtimeUsage(options, index.usage());
    const runtime = createUiRuntimeConfig(session.current.compiled, usage);
    const source = `export const config = ${JSON.stringify(runtime)} as const;\nexport default config;\n`;
    await writeRuntimeModule(output, source, false);
  }
  await publish();

  let retry = false;
  return {
    ignored,
    files: () => [...index.files(), ...session.current.paths.inputs, ...aliases],
    async change(file: string, event: 'create' | 'update' | 'delete') {
      const previous = session.current;
      await session.change(file, event);
      const rebuild = previous !== session.current || aliases.includes(file) || retry;
      if (!rebuild && !isSource(file) && !isMarkdown(file)) return;
      // A new/deleted route changes the roots. Ordinary edits update just one file's edges.
      const edit = !rebuild && event === 'update';
      if (edit && !index.matches(file)) return;
      retry = true;
      if (edit) await index.update(file, await readFile(file, 'utf8'));
      else index = await collect();
      await publish();
      retry = false;
    },
  };
}
