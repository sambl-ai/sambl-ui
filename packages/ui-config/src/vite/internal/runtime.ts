import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createUiRuntimeConfig, type UiConfig, type UiRuntimeUsage } from '../../index';
import type { ActiveProject } from '../../internal/project-session';
import { runtimeUsage } from '../../internal/runtime-usage';
import { createUiUsageIndex } from '../../internal/scan-usage';
import { createSourceIndex, type ResolveSource } from '../../internal/source-index';
import { isSource } from '../../internal/source-paths';
import { htmlModule, type SourcePaths } from './entries';

export type SamblUiOptions = Partial<Omit<UiRuntimeUsage, 'sites'>> & {
  /** Select a platform. Defaults to web or the project's first platform if web is absent. */
  platform?: string;
  /** Override automatic source discovery with a file or directory, or disable it. */
  scan?: string | false;
  /** Optional project token contract JSON path, relative to Vite root. */
  contract?: string;
  /** Optional compiler overrides or their JSON path, relative to Vite root. */
  config?: UiConfig | string;
  /** Emit a Vite CSS asset or retain provider-owned inline styles. Defaults to external. */
  stylesheet?: 'external' | 'inline';
  /** Override the generated sambl.d.ts location, or disable project declarations. */
  typesOut?: string | false;
};

async function sources(
  project: ActiveProject,
  options: SamblUiOptions,
  paths: SourcePaths,
  resolver: ResolveSource,
) {
  if (options.scan === false) return;
  const full = createUiRuntimeConfig(project.compiled);
  const scan = options.scan === undefined ? undefined : resolve(paths.root, options.scan);
  if (scan && ((await stat(scan)).isDirectory() || (!isSource(scan) && !/\.html?$/i.test(scan)))) {
    const index = await createUiUsageIndex(scan, full);
    return { ...index, files: () => [scan] };
  }
  return createSourceIndex(
    paths.root,
    paths.ignored,
    full,
    resolver,
    scan ? [scan] : paths.entries,
    {
      fallback: true,
      htmlModule,
      resolveGlobAlias: paths.resolveGlobAlias,
    },
  );
}

export async function createRuntime(
  project: ActiveProject,
  options: SamblUiOptions,
  paths: SourcePaths,
  resolver: ResolveSource,
) {
  const index = await sources(project, options, paths, resolver);
  let usage = runtimeUsage(options, index?.usage());
  let selected: ReturnType<typeof createUiRuntimeConfig> | undefined;
  const config = () => {
    selected ??= createUiRuntimeConfig(project.compiled, usage);
    return selected;
  };
  return {
    files: () => index?.files() ?? [],
    matches: (file: string) => index?.matches(file),
    async update(file: string, content: string | undefined, resolveId: ResolveSource) {
      await index?.update(file, content, resolveId);
      const next = runtimeUsage(options, index?.usage());
      if (JSON.stringify(next) === JSON.stringify(usage)) return false;
      usage = next;
      selected = undefined;
      return true;
    },
    cssSource() {
      return config().css;
    },
    moduleSource(externalCss = false) {
      const value = config();
      const runtime = externalCss ? { ...value, css: '' } : value;
      const stylesheet = externalCss ? 'import "virtual:sambl-ui-config/styles.css";\n' : '';
      return `${stylesheet}export const config = ${JSON.stringify(runtime)};\nexport default config;\n`;
    },
  };
}
