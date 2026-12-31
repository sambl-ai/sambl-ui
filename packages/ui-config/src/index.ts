import {
  createTokenValueResolver,
  expandTokenContractExtends,
  getPlatformCollection,
  migrateTokenContractComponentSizes,
  type TokenContractV1,
  validateTokenContract,
} from '@sambl/token-contract';
import { strToU8, zipSync } from 'fflate';
import { compileRecipes } from './internal/compile-recipes';
import {
  emitDefaultTypegen,
  emitPandaConfig,
  emitPreset,
  emitReadme,
  emitSystem,
  emitTypegen,
  recipeKey,
} from './internal/emit';
import { emitRecipeCssFiles } from './internal/emit-recipe-css';
import { json, sortedEntries } from './internal/json';
import { migrateLegacyUiConfig } from './internal/legacy-config';
import {
  appendPlatformTokens,
  modeConfiguration,
  responsiveConditions,
} from './internal/mode-configuration';
import { archiveSources, platformArchiveFiles } from './internal/platform-archive';
import { selectPlatform } from './internal/platform-selection';
import { includeSites } from './internal/recipe-includes';
import { recipeUsage } from './internal/recipe-usage';
import { resolveUiRecipes } from './internal/resolve-recipes';
import { runtimeArchiveFiles } from './internal/runtime-archive';
import {
  createRuntimeConfig,
  emitRuntimeConfig,
  requireRuntimeConfig,
} from './internal/runtime-config';
import { selectRuntimeConfig } from './internal/select-runtime';
import { createStarterUiConfig, mergeUiConfig } from './internal/starter-structure';
import {
  compileStyleTokens,
  compileTypographyPresets,
  emitStyleSystem,
  emitStyleTypes,
} from './internal/style-system';
import { compilePandaTokens } from './internal/tokens';
import type {
  UiConfig,
  UiConfigCompilation,
  UiConfigCompiler,
  UiConfigPlatformCompilations,
  UiRuntimeConfig,
  UiRuntimeUsage,
} from './types';

export { modeAttributeName, modeScope } from './internal/mode-attributes';
export { platformModuleName } from './internal/platform-module-name';
export type * from './types';
export { createStarterUiConfig, emitDefaultTypegen };

const compileUiConfigInner: UiConfigCompiler = (source, config = {}, options = {}) => {
  const authored = migrateLegacyUiConfig(config);
  if (authored.diagnostics.length)
    return { files: {}, diagnostics: authored.diagnostics, metadata: { recipes: [] } };
  const migrated = migrateTokenContractComponentSizes(source);
  const selected =
    options.platform !== undefined
      ? selectPlatform(migrated.contract, authored.config, options.platform)
      : undefined;
  const expanded = expandTokenContractExtends(selected?.contract ?? migrated.contract);
  const contract = expanded.contract;
  const diagnostics = [...expanded.issues, ...validateTokenContract(contract).issues];
  if (diagnostics.some((issue) => issue.severity === 'error')) {
    return { files: {}, diagnostics, metadata: { recipes: [] } };
  }
  const effectiveConfig = mergeUiConfig(selected?.config ?? authored.config, contract);
  const resolve = createTokenValueResolver(contract);
  const { selectors, conditions, issues } = modeConfiguration(
    contract,
    effectiveConfig,
    selected?.selection.mode,
    selected?.selection.collection,
  );
  diagnostics.push(...issues);
  if (diagnostics.some((issue) => issue.severity === 'error')) {
    return { files: {}, diagnostics, metadata: { recipes: [] } };
  }
  const { recipes, metadata } = compileRecipes(
    contract,
    effectiveConfig,
    resolve,
    selectors,
    diagnostics,
  );
  if (selected) metadata.platform = selected.selection;
  const pandaTokens = compilePandaTokens(contract, resolve, selectors);
  diagnostics.push(...pandaTokens.diagnostics);
  const styleTokens = compileStyleTokens(contract);
  const styleConditions = responsiveConditions(contract, selected?.selection.mode);
  const typography = compileTypographyPresets(contract, resolve, selectors);
  const css = emitRecipeCssFiles(recipes, { ...conditions, ...styleConditions });
  diagnostics.push(...css.diagnostics);
  diagnostics.push(...typography.diagnostics);
  Object.assign(pandaTokens.globalCss, typography.styles);
  if (!selected) appendPlatformTokens(contract, resolve, effectiveConfig, pandaTokens.globalCss);
  if (diagnostics.some((issue) => issue.severity === 'error')) {
    return { files: {}, diagnostics, metadata };
  }
  const files: Record<string, string> = {
    ...css.files,
    'contract.json': json(migrated.contract),
    'config.json': json(effectiveConfig),
    'panda.config.ts': emitPandaConfig(),
    'sambl/preset.ts': emitPreset(recipes, conditions, pandaTokens),
    'sambl/system.ts': emitSystem(metadata.recipes),
    'sambl/style-system.ts': emitStyleSystem(
      styleTokens,
      styleConditions,
      typography.classes,
      typography.values,
    ),
    'sambl/style-types.ts': emitStyleTypes(styleTokens, styleConditions, typography.classes),
    'sambl/default-style-types.ts': emitStyleTypes(
      styleTokens,
      styleConditions,
      typography.classes,
      true,
    ),
    'postcss.config.cjs': 'module.exports = { plugins: { "@pandacss/dev/postcss": {} } };\n',
    'sambl.css': '@layer reset, base, tokens, recipes, utilities;\n',
    'sambl/recipe-types.ts': emitTypegen(metadata.recipes),
    'sambl/compositions.ts': `// Generated child recipe relationships; child CSS remains in its own recipe.\nexport const compositions = ${json(Object.fromEntries(metadata.recipes.filter((recipe) => recipe.compositions).map((recipe) => [recipeKey(recipe.component, recipe.section), recipe.compositions]))).trimEnd()} as const;\n`,
    'sambl/diagnostics.json': json(diagnostics),
    'README.md': emitReadme(),
  };
  const result: UiConfigCompilation = { files, diagnostics, metadata };
  result.runtimeConfig = createRuntimeConfig(result, {
    styleTokens,
    conditions: styleConditions,
    typography: typography.classes,
    typographyValues: typography.values,
  });
  files['sambl/config.ts'] = emitRuntimeConfig(result);
  return result;
};

export const compileUiConfig: UiConfigCompiler = (contract, config, options) => {
  try {
    return compileUiConfigInner(contract, config, options);
  } catch (error) {
    return {
      files: {},
      diagnostics: [
        {
          code: 'SCHEMA_INVALID',
          path: 'contract',
          message: error instanceof Error ? error.message : String(error),
          severity: 'error',
        },
      ],
      metadata: { recipes: [] },
    };
  }
};

/** Compile independent payloads for every mode of the selected platform collection. */
export const compileUiConfigPlatforms = (
  contract: TokenContractV1,
  config?: UiConfig,
): UiConfigPlatformCompilations => {
  const collection = getPlatformCollection(contract);
  const modes = collection ? contract.modeCollections[collection]?.modes : undefined;
  if (!modes?.length) return { default: compileUiConfig(contract, config) };
  return Object.fromEntries(
    modes.map((platform) => [platform, compileUiConfig(contract, config, { platform })]),
  );
};

/** Select at build time, before serializing the data passed to SamblProvider. */
export const createUiRuntimeConfig = (
  result: UiConfigCompilation,
  usage?: UiRuntimeUsage,
): UiRuntimeConfig => {
  const config = requireRuntimeConfig(result);
  if (!usage) return config;
  const { components, tokens, presets } = usage;
  const sites = [...(usage.sites ?? []), ...includeSites(config, usage.recipes)];
  const owners = new Set(sites.map(({ component }) => component));
  for (const component of components) {
    if (!owners.has(component)) sites.push({ component, part: '*', props: {} });
  }
  const recipes = resolveUiRecipes(
    config,
    [...new Set([...components, ...owners])],
    result.metadata,
  );
  const selected = owners.size ? recipeUsage(config, result.metadata, sites) : undefined;
  return selectRuntimeConfig(result, { recipes, tokens, presets, usage: selected });
};

const zipFiles = (files: Record<string, string>): Uint8Array => {
  const mtime = new Date();
  return zipSync(
    Object.fromEntries(sortedEntries(files).map(([path, content]) => [path, strToU8(content)])),
    { level: 6, mtime },
  );
};

export type UiConfigArchiveOptions = {
  includeSources?: boolean;
  /** Extra portable JSON references placed once under source/, never imported by runtime config. */
  additionalSources?: Record<string, string>;
};

const appendAdditionalSources = (
  files: Record<string, string>,
  sources: Record<string, string> | undefined,
): void => {
  for (const [name, content] of Object.entries(sources ?? {})) {
    if (!/^[a-z][a-z0-9-]*\.json$/.test(name)) {
      throw new Error(`Invalid additional source name ${name}`);
    }
    const path = `source/${name}`;
    if (Object.hasOwn(files, path)) throw new Error(`Duplicate archive source ${path}`);
    files[path] = `${JSON.stringify(JSON.parse(content))}\n`;
  }
};

/** Ready-to-use native runtime export; source documents are optional, never browser imports. */
export const createUiConfigArchive = (
  result: UiConfigCompilation,
  options: UiConfigArchiveOptions = {},
): Uint8Array => {
  if (result.diagnostics.some((issue) => issue.severity === 'error')) {
    throw new Error('Cannot archive a UI configuration with compilation errors');
  }
  const output = runtimeArchiveFiles(result);
  if (options.includeSources) Object.assign(output, archiveSources(result));
  appendAdditionalSources(output, options.additionalSources);
  return zipFiles(output);
};

export const createUiConfigPlatformsArchive = (
  results: UiConfigPlatformCompilations,
  options: UiConfigArchiveOptions & { stylesheet?: 'inline' | 'external' } = {},
): Uint8Array => {
  const files = platformArchiveFiles(results, options.stylesheet === 'external');
  const first = Object.values(results)[0];
  if (options.includeSources && first) Object.assign(files, archiveSources(first));
  appendAdditionalSources(files, options.additionalSources);
  return zipFiles(files);
};

export const compileUiConfigArchive = (contract: TokenContractV1, config?: UiConfig): Uint8Array =>
  createUiConfigPlatformsArchive(compileUiConfigPlatforms(contract, config));

export { mediaBoundsFor } from './internal/media';
