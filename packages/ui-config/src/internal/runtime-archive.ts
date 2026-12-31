import type { UiConfigCompilation, UiRuntimeConfig, UiStyle } from '../types';
import { pandaExportName, recipeKey } from './emit';
import { orderMediaCss } from './mode-configuration';
import { compileGlobalStyle, type RecipeConditionMap, type RecipeCssTemplates } from './recipe-css';
import type { PandaSlotRecipe } from './recipes';
import { tokenVariable } from './token-css';

type Preset = {
  globalCss: Record<string, UiStyle>;
  conditions: { extend: RecipeConditionMap };
  theme: {
    extend: {
      tokens: Record<string, unknown>;
      semanticTokens: Record<string, unknown>;
      slotRecipes: Record<string, PandaSlotRecipe>;
      keyframes: Record<string, Record<string, UiStyle>>;
    };
  };
};

const variablesIn = (value: string): string[] =>
  [...value.matchAll(/var\(\s*(--(?:\\.|[^\s,)\\])+)/gi)].map((match) => match[1] ?? '');
const classSelector = (name: string): string =>
  `.${name.replace(/[^a-zA-Z0-9_-]/g, (character) => `\\${character.codePointAt(0)?.toString(16)} `)}`;

const renderSlots = (slots: Record<string, string>, name: (slot: string) => string): string =>
  Object.entries(slots)
    .map(([slot, css]) => css.replaceAll('__SAMBL_RECIPE_SELECTOR__', classSelector(name(slot))))
    .join('');

function recipeSheet(css: Omit<RecipeCssTemplates, 'diagnostics'>): string {
  const base = renderSlots(css.base, (slot) => `${css.className}__${slot}`);
  const variants = Object.entries(css.variants)
    .flatMap(([axis, options]) =>
      Object.entries(options).map(([value, slots]) =>
        renderSlots(
          slots,
          (slot) => `${css.className}__${slot}--${axis}_${value.replace(/\s+/g, '')}`,
        ),
      ),
    )
    .join('');
  const compounds = css.compounds
    .map(({ css: slots }, index) =>
      renderSlots(slots, (slot) => `${css.className}__${slot}--compound_${index}`),
    )
    .join('');
  return `@layer recipes.slots{@layer _base{${base}}${variants}${compounds}}`;
}

function collectTokens(tree: Record<string, unknown>, style: UiStyle, path: string[] = []): void {
  if (Object.hasOwn(tree, 'value')) {
    const category = path[0];
    if (!category) return;
    const variable = tokenVariable(path.slice(1).join('.'), category).slice(4, -1);
    const add = (value: unknown, target: UiStyle): void => {
      if (typeof value === 'object' && value !== null) {
        for (const [condition, child] of Object.entries(value)) {
          if (condition === 'base') add(child, target);
          else {
            target[condition] ??= {};
            const nested = target[condition] as UiStyle;
            add(child, nested);
          }
        }
      } else
        target[variable] =
          category === 'fonts' &&
          typeof value === 'string' &&
          !value.includes(',') &&
          !value.startsWith('var(')
            ? `${value}, ui-sans-serif, system-ui, sans-serif`
            : value;
    };
    add(tree.value, style);
    return;
  }
  for (const [key, child] of Object.entries(tree))
    if (typeof child === 'object' && child !== null)
      collectTokens(child as Record<string, unknown>, style, [...path, key]);
}

/** Token collection order must not let later base values override an earlier mode branch. */
function baseBeforeConditions(style: UiStyle): UiStyle {
  const nested = (value: unknown): value is UiStyle =>
    value !== null && typeof value === 'object' && !Array.isArray(value);
  return Object.fromEntries(
    Object.entries(style)
      .sort(([, left], [, right]) => Number(nested(left)) - Number(nested(right)))
      .map(([key, value]) => [key, nested(value) ? baseBeforeConditions(value) : value]),
  );
}

function renderGlobals(css: Record<string, UiStyle>, conditions: RecipeConditionMap): string {
  const rootConditions = Object.fromEntries(
    Object.entries(conditions).map(([key, value]) => [
      key,
      typeof value === 'string' && !value.startsWith('@') ? value.replace(/\s*&$/, '') : value,
    ]),
  );
  return Object.entries(orderMediaCss(css))
    .map(([selector, styles]) =>
      selector.startsWith('@')
        ? `${selector}{${renderGlobals(styles as Record<string, UiStyle>, conditions)}}`
        : compileGlobalStyle(
            baseBeforeConditions(styles as UiStyle),
            selector,
            selector === ':where(:root, :host)' ? rootConditions : conditions,
          ),
    )
    .join('');
}

/** Keep variables reachable from recipes or public style tokens, including all mode definitions. */
function pruneVariables(
  globals: Record<string, UiStyle>,
  recipeCss: string,
  selectedValues?: string[],
): Record<string, UiStyle> {
  const definitions = new Map<string, string[]>();
  const needed = new Set(variablesIn(recipeCss));
  const include = (value: string) => {
    for (const dependency of variablesIn(value)) needed.add(dependency);
  };
  selectedValues?.forEach(include);
  const visit = (node: UiStyle): void => {
    for (const [key, value] of Object.entries(node)) {
      if (key.startsWith('--')) {
        definitions.set(key, [...(definitions.get(key) ?? []), String(value)]);
        if (!selectedValues && /-(core|semantic)-/.test(key)) needed.add(key);
      } else if (typeof value === 'object' && value !== null) visit(value as UiStyle);
      else if (selectedValues && typeof value === 'string') include(value);
    }
  };
  visit(globals);
  // Set iteration also visits newly discovered dependencies, once per variable.
  for (const variable of needed) definitions.get(variable)?.forEach(include);
  const prune = (node: UiStyle): UiStyle =>
    Object.fromEntries(
      Object.entries(node).flatMap(([key, value]) => {
        if (key.startsWith('--')) return needed.has(key) ? [[key, value]] : [];
        if (typeof value !== 'object' || value === null) return [[key, value]];
        const child = prune(value as UiStyle);
        return Object.keys(child).length ? [[key, child]] : [];
      }),
    );
  return prune(globals) as Record<string, UiStyle>;
}

function readPreset(result: UiConfigCompilation): Preset {
  const source = result.files['sambl/preset.ts'];
  if (!source) throw new Error('The compiled configuration has no preset');
  return JSON.parse(source.slice(source.indexOf('{'), source.lastIndexOf(' as const;'))) as Preset;
}

export function compileRuntimeStyles(result: UiConfigCompilation) {
  const preset = readPreset(result);
  const templates = Object.fromEntries(
    Object.entries(preset.theme.extend.slotRecipes).map(([name, recipe]) => {
      const source = result.files[`sambl/recipe-css/${recipe.className}.ts`];
      if (!source) throw new Error(`Missing CSS templates for ${recipe.className}`);
      const css = JSON.parse(
        source.slice(source.indexOf('{'), source.lastIndexOf(' as const;')),
      ) as Omit<RecipeCssTemplates, 'diagnostics'>;
      return [name, { ...css, diagnostics: [] }];
    }),
  );
  return { templates, css: renderStyles(preset, Object.values(templates)) };
}

export function compileSelectedCss(
  result: UiConfigCompilation,
  config: Omit<UiRuntimeConfig, 'css'>,
) {
  const preset = readPreset(result);
  const retained = new Set(Object.values(config.typography));
  for (const name of Object.values(result.runtimeConfig?.typography ?? {})) {
    if (!retained.has(name)) delete preset.globalCss[`.${name}`];
  }
  const values = [...Object.values(config.styleTokens), ...Object.values(config.typographyValues)];
  const templates = Object.values(config.recipeDefinitions).map(({ css }) => css);
  return renderStyles(
    preset,
    templates,
    values.flatMap((group) => Object.values(group)),
  );
}

function renderStyles(
  preset: Preset,
  templates: Omit<RecipeCssTemplates, 'diagnostics'>[],
  selectedValues?: string[],
): string {
  const { tokens, semanticTokens, keyframes } = preset.theme.extend;
  const conditions = preset.conditions.extend;
  const recipes = templates.map(recipeSheet).join('');
  const tokenStyles: UiStyle = {};
  collectTokens(tokens, tokenStyles);
  collectTokens(semanticTokens, tokenStyles);
  const globals = { ':where(:root, :host)': tokenStyles, ...preset.globalCss };
  // Preserve static tokens beside scoped component tokens on the shared root selector.
  globals[':where(:root, :host)'] = { ...tokenStyles, ...preset.globalCss[':where(:root, :host)'] };
  const animations = Object.entries(keyframes)
    .filter(([name]) => recipes.includes(name))
    .map(
      ([name, frames]) =>
        `@keyframes ${name}{${Object.entries(frames)
          .map(([selector, style]) => compileGlobalStyle(style, selector))
          .join('')}}`,
    )
    .join('');
  const variables = pruneVariables(globals, recipes + animations, selectedValues);
  return `@layer reset, base, tokens, recipes, utilities;\n@layer tokens{${renderGlobals(variables, conditions)}}\n${animations}\n${recipes}\n`;
}

export function runtimeArchiveFiles(result: UiConfigCompilation): Record<string, string> {
  const { templates, css } = compileRuntimeStyles(result);
  const calls = result.metadata.recipes.map((recipe) => {
    const key = recipeKey(recipe.component, recipe.section);
    return {
      key: JSON.stringify(key),
      name: pandaExportName(key),
      call: `createStaticRecipe(recipeCss.${pandaExportName(key)}, ${JSON.stringify(Object.keys(recipe.variants))}, ${JSON.stringify(recipe.variants)})`,
    };
  });
  const files = Object.fromEntries(
    Object.entries(result.files).filter(([path]) =>
      [
        'sambl/style-system.ts',
        'sambl/style-types.ts',
        'sambl/recipe-types.ts',
        'sambl/compositions.ts',
        'sambl/config.ts',
      ].includes(path),
    ),
  );
  // One module lets ZIP compression share repeated selectors across recipes and
  // keeps the consumer's generated directory small. Named exports remain tree-shakeable.
  files['sambl/recipe-css.ts'] = Object.entries(templates)
    .map(
      ([name, { diagnostics: _diagnostics, ...css }]) =>
        `export const ${name} = ${JSON.stringify(css)} as const;`,
    )
    .join('\n');
  const typeImports =
    "import type {} from './recipe-types';\nimport type {} from './style-types';\n";
  const entries = calls.map(({ key, call }) => `${key}: ${call}`);
  const named = calls.map(
    ({ key, name, call }) => `export const ${name} = { ${key}: /* @__PURE__ */ ${call} } as const;`,
  );
  files['sambl/recipes.ts'] =
    `${typeImports}import { createStaticRecipe } from '@sambl/ui';\nimport * as recipeCss from './recipe-css';\n${named.join('\n')}\n`;
  files['sambl/system.ts'] =
    `${typeImports}import { createStaticRecipe, type SamblSystem } from '@sambl/ui';\nimport { styleSystem } from './style-system';\nimport * as recipeCss from './recipe-css';\nexport const system: SamblSystem = { ...styleSystem, recipes: {${entries.join(',')}} };\n`;
  files['sambl.css'] = css;
  files['README.md'] = runtimeReadme;
  return files;
}

const runtimeReadme = `# Use this Sambl configuration

This ZIP contains a ready-to-use runtime configuration. No Panda, PostCSS plugin, code generation or compiler dependency is required.

1. Copy the \`sambl/\` directory into your application's \`src/\` directory.
2. Install the React library: \`pnpm add @sambl/ui react react-dom\`.
3. Pass the generated configuration to the provider:

\`\`\`tsx
import { Button, SamblProvider } from '@sambl/ui';
import config from './sambl/config';

export function App() {
  return <SamblProvider config={config}><Button.Root>Continue</Button.Root></SamblProvider>;
}
\`\`\`

The configuration includes its CSS and connects the generated recipe and style types through its import. SamblProvider installs the stylesheet and enables its reset by default; use \`resetCss={false}\` when the application already supplies a reset. No separate CSS or type import is required. Keep the generated TypeScript files within tsconfig's include paths.

For a legacy manual system integration, the archive also contains \`sambl/system.ts\` and \`sambl.css\`; pass \`system\` to the provider and import that stylesheet once instead of passing \`config\`. Do not install the same CSS through both paths.

To obtain independent platform downloads, use the platform archive API or the ZIP export. It produces one configuration directory per mode of the selected platform collection. Theme and media modes remain available inside each configuration.

Replace the generated directory as a unit when exporting an updated design. Source documents are optional and live under \`source/\`; they are not browser dependencies.
`;
