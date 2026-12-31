import { linkedPart } from '../agent/ui-code-recipes';
import { toTypographyStyleName } from '../compile/styles-shared';
import { collectVariablePlans } from '../compile/variables';
import { createComponentTokenResolver } from '../component-resolver';
import {
  badgeTypography,
  listItemTypography,
  pimpleTypography,
  semanticTextTypography,
} from '../content-typography';
import type { TokenCompileVariablePlan, TokenContractV1 } from '../contracts';
import { controlTypography, inlineInputTypography } from '../control-typography';
import { layerBindings, type Variables } from './bindings';
import { fieldWrapper } from './field-wrapper';
import { partVariants } from './native-parts';
import { originalFamilies, originalName } from './originals';
import { presentKit } from './presentation';
import { selections } from './selections';
import { templates } from './templates';
import type { FigmaKitFamily, FigmaKitPlan } from './types';

export type * from './types';

/** Only known recipe identities can author native components. */
export const hasFigmaKitTemplate = (recipe: string) =>
  templates.has(recipe) || Boolean(originalName(recipe));

export type FigmaKitOptions = { families?: readonly string[] };
function typography(
  contract: TokenContractV1,
  recipe: string,
): { text: Record<string, string>; value?: Record<string, string> } {
  switch (recipe) {
    case 'link':
      return { text: { base: 'semantic.typography.semantic.paragraph-m.default' } };
    case 'list-item': {
      const { title, value } = listItemTypography(contract);
      return { text: title, value };
    }
    case 'badge':
      return { text: badgeTypography(contract) };
    case 'pimple':
      return { text: pimpleTypography(contract) };
    case 'semantic-text':
      return { text: semanticTextTypography(contract) };
    case 'inline-input':
      return { text: inlineInputTypography(contract) };
    default:
      return {
        text: controlTypography(
          contract,
          recipe,
          ['button', 'flex-button', 'segment'].includes(recipe) ? 'accent' : 'default',
        ),
      };
  }
}
const style = (path: string | undefined) => (path ? toTypographyStyleName(path) : undefined);

export function buildFigmaComponentKit(
  contract: TokenContractV1,
  plans: readonly TokenCompileVariablePlan[],
  options: FigmaKitOptions = {},
): FigmaKitPlan {
  const resolve = createComponentTokenResolver(contract);
  const variables = new Map(
    plans.map(({ tokenPath, collectionName, variableName }) => [
      tokenPath,
      { collectionName, variableName },
    ]),
  );
  const families: FigmaKitFamily[] = [];
  const unsupported: string[] = [];
  const originals: string[] = [];
  const requested = options.families ? new Set(options.families) : undefined;
  for (const recipe of Object.keys(contract.components.items).sort()) {
    const nameFromSource = originalName(recipe);
    if (nameFromSource) {
      if (!requested || requested.delete(nameFromSource)) originals.push(recipe);
      continue;
    }
    const template = templates.get(recipe);
    const definition = contract.components.items[recipe];
    if (!template || definition.dimensions === undefined) {
      unsupported.push(recipe);
      continue;
    }
    const [name, render] = template;
    if (requested && !requested.has(name)) continue;
    const type = typography(contract, recipe);
    const variants = selections(recipe, definition).map(({ axes, selection }) => {
      const result = resolve(recipe, selection);
      if (result.issues.length) throw new Error(result.issues[0].message);
      const size = axes.size ?? axes.variant ?? 'base';
      const styles = { text: style(type.text[size]), value: style(type.value?.[size]) };
      return { axes, root: render({ axes, recipe, styles, ...layerBindings(result, variables) }) };
    });
    if (!variants.length) throw new Error(`No valid Figma variants for ${name}`);
    families.push({ name, recipe, variants });
    requested?.delete(name);
  }
  if (requested?.size)
    throw new Error(`Unknown or unsupported Figma families: ${[...requested].join(', ')}`);
  const source = originalFamilies(originals, variables, unsupported);
  expandParts([...source.families, ...source.dependencies], contract, variables, resolve);
  const fields = source.families.filter((f) => linkedPart(f.recipe)?.owner === 'field');
  const wrapper = fieldWrapper(contract.components, fields, variables);
  if (wrapper?.source) {
    source.dependencies.push(wrapper);
    for (const field of fields) {
      if (field.source) field.source.requires = [...field.source.requires, wrapper.source.id];
    }
  }
  families.push(...source.families);
  return presentKit(
    {
      schemaVersion: 1,
      families,
      unsupported,
      ...(source.dependencies.length ? { dependencies: source.dependencies } : {}),
    },
    contract.components,
  );
}

function expandParts(
  entries: FigmaKitFamily[],
  contract: TokenContractV1,
  variables: Variables,
  resolve: ReturnType<typeof createComponentTokenResolver>,
) {
  for (const family of entries) {
    const recipe = family.recipe;
    if (recipe !== 'chip' && recipe !== 'segment') continue;
    const definition = contract.components.items[recipe];
    if (!definition) continue;
    const type = typography(contract, recipe);
    family.variants = partVariants(
      family,
      selections(recipe, definition).map(({ axes, selection }) => {
        const result = resolve(recipe, selection);
        if (result.issues.length) throw new Error(result.issues[0].message);
        return {
          axes,
          style: { ...layerBindings(result, variables), textStyle: style(type.text[axes.size]) },
        };
      }),
    );
  }
}

/** Compile the same component definitions used by full Apply without targeting a live document. */
export function compileFigmaComponentKit(
  contract: TokenContractV1,
  options?: FigmaKitOptions,
): FigmaKitPlan {
  return buildFigmaComponentKit(contract, collectVariablePlans({ contract }), options);
}
