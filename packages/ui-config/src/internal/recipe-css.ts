import type { RecipeCssTemplates, StyleCondition, UiSlotStyles, UiStyle } from '../types';
import { splitSelectors } from './css-selectors';
import type { PandaSlotRecipe } from './recipes';

export type { RecipeCssTemplates } from '../types';
export type RecipeConditionMap = Record<string, string | readonly StyleCondition[]>;
/** Selector marker consumed by @sambl/ui's responsive recipe renderer. */
export const RECIPE_SELECTOR_PLACEHOLDER = '__SAMBL_RECIPE_SELECTOR__';

const unitless = new Set([
  'animationIterationCount',
  'aspectRatio',
  'borderImageOutset',
  'borderImageSlice',
  'borderImageWidth',
  'boxFlex',
  'boxFlexGroup',
  'boxOrdinalGroup',
  'columnCount',
  'columns',
  'fillOpacity',
  'flex',
  'flexGrow',
  'flexPositive',
  'flexShrink',
  'flexNegative',
  'flexOrder',
  'floodOpacity',
  'fontWeight',
  'gridArea',
  'gridColumn',
  'gridColumnEnd',
  'gridColumnSpan',
  'gridColumnStart',
  'gridRow',
  'gridRowEnd',
  'gridRowSpan',
  'gridRowStart',
  'lineClamp',
  'lineHeight',
  'opacity',
  'order',
  'orphans',
  'scale',
  'stopOpacity',
  'strokeDasharray',
  'strokeDashoffset',
  'strokeMiterlimit',
  'strokeOpacity',
  'strokeWidth',
  'tabSize',
  'widows',
  'zIndex',
  'zoom',
  'WebkitLineClamp',
]);

const builtInConditions: Record<string, string> = {
  _hover: '&:hover, &[data-hover]',
  _active: '&:active, &[data-active]',
  _focus: '&:focus, &[data-focus]',
  _focusVisible: '&:focus-visible, &[data-focus-visible]',
  _disabled: '&:disabled, &[data-disabled]',
  _checked: '&:checked, &[data-state="checked"]',
  _selected: '&[aria-selected="true"], &[data-selected]',
  _before: '&::before',
  _after: '&::after',
  _placeholder: '&::placeholder',
};

const cssName = (name: string): string => {
  if (name.startsWith('--')) return name;
  const kebab = name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
  return kebab.startsWith('webkit-') || kebab.startsWith('moz-') ? `-${kebab}` : kebab;
};

const cssValue = (name: string, value: unknown): string | undefined => {
  if (typeof value === 'string') return value;
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  if (value === 0 || name.startsWith('--') || unitless.has(name)) return String(value);
  return `${value}px`;
};

const nestSelectors = (parents: string, nested: string): string =>
  splitSelectors(parents)
    .flatMap((parent) => splitSelectors(nested).map((child) => child.replaceAll('&', parent)))
    .join(', ');

const wrapAtRules = (rule: string, atRules: readonly string[]): string =>
  atRules.reduceRight((css, atRule) => `${atRule}{${css}}`, rule);

type CssContext = {
  conditions: RecipeConditionMap;
  diagnostics: string[];
  path: string;
};

const conditionBranches = (name: string, context: CssContext): StyleCondition[] | undefined => {
  const definition =
    context.conditions[name.slice(1)] ?? context.conditions[name] ?? builtInConditions[name];
  if (!definition) {
    context.diagnostics.push(`${context.path}.${name}: unknown CSS condition`);
    return undefined;
  }
  if (typeof definition === 'string') {
    return definition.startsWith('@')
      ? [{ query: definition }]
      : [{ query: '', selector: definition }];
  }
  return [...definition];
};

function compileStyle(
  style: UiStyle,
  selector: string,
  atRules: readonly string[],
  context: CssContext,
): string {
  const output: string[] = [];
  let declarations: string[] = [];
  const flush = () => {
    if (declarations.length === 0) return;
    output.push(wrapAtRules(`${selector}{${declarations.join('')}}`, atRules));
    declarations = [];
  };
  for (const [name, value] of Object.entries(style)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        const resolved = cssValue(name, item);
        if (resolved === undefined)
          context.diagnostics.push(`${context.path}.${name}: unsupported CSS value`);
        else declarations.push(`${cssName(name)}:${resolved};`);
      }
      continue;
    }
    if (typeof value !== 'object') {
      const resolved = cssValue(name, value);
      if (resolved === undefined)
        context.diagnostics.push(`${context.path}.${name}: unsupported CSS value`);
      else declarations.push(`${cssName(name)}:${resolved};`);
      continue;
    }
    flush();
    output.push(compileNested(name, value as UiStyle, selector, atRules, context));
  }
  flush();
  return output.join('');
}

/** Serialize already-resolved global CSS with the same rules as recipe declarations. */
export function compileGlobalStyle(
  style: UiStyle,
  selector: string,
  conditions: RecipeConditionMap = {},
): string {
  const diagnostics: string[] = [];
  const css = compileStyle(style, selector, [], { conditions, diagnostics, path: selector });
  if (diagnostics.length) throw new Error(diagnostics.join('\n'));
  return css;
}

function compileNested(
  name: string,
  style: UiStyle,
  selector: string,
  atRules: readonly string[],
  context: CssContext,
): string {
  const childContext = { ...context, path: `${context.path}.${name}` };
  if (name.startsWith('@')) return compileStyle(style, selector, [...atRules, name], childContext);
  if (name.includes('&'))
    return compileStyle(style, nestSelectors(selector, name), atRules, childContext);
  if (name.startsWith('_')) {
    const branches = conditionBranches(name, context);
    return (branches ?? [])
      .map((branch) =>
        compileStyle(
          style,
          branch.selector ? nestSelectors(selector, branch.selector) : selector,
          branch.query ? [...atRules, branch.query] : atRules,
          childContext,
        ),
      )
      .join('');
  }
  context.diagnostics.push(`${context.path}.${name}: unsupported nested selector`);
  return '';
}

const compileSlots = (
  styles: UiSlotStyles,
  conditions: RecipeConditionMap,
  diagnostics: string[],
  path: string,
): Record<string, string> =>
  Object.fromEntries(
    Object.entries(styles).map(([slot, style]) => [
      slot,
      compileStyle(style, RECIPE_SELECTOR_PLACEHOLDER, [], {
        conditions,
        diagnostics,
        path: `${path}.${slot}`,
      }),
    ]),
  );

/** Precompile a resolved Panda slot recipe into CSS templates for runtime class substitution. */
export function compileRecipeCss(
  recipe: PandaSlotRecipe,
  conditions: RecipeConditionMap = {},
): RecipeCssTemplates {
  const diagnostics: string[] = [];
  return {
    className: recipe.className,
    defaults: { ...recipe.defaultVariants },
    base: compileSlots(recipe.base, conditions, diagnostics, `${recipe.className}.base`),
    variants: Object.fromEntries(
      Object.entries(recipe.variants).map(([axis, values]) => [
        axis,
        Object.fromEntries(
          Object.entries(values).map(([value, styles]) => [
            value,
            compileSlots(styles, conditions, diagnostics, `${recipe.className}.${axis}.${value}`),
          ]),
        ),
      ]),
    ),
    compounds: recipe.compoundVariants.map(({ css, ...when }) => ({
      when: when as Record<string, string>,
      css: compileSlots(css, conditions, diagnostics, `${recipe.className}.compound`),
    })),
    diagnostics,
  };
}
