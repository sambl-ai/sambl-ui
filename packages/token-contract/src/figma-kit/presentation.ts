import {
  componentCategoryReference,
  resolveComponentCategories,
  resolveComponentCategory,
} from '../component-categories';
import type { TokenComponentsSection, TokenLayerDefinitions } from '../contracts';
import { parseComponentLayerReference } from '../internal/component-layer-reference';
import { migrateComponentCategories } from '../migration';
import type { FigmaKitFamily, FigmaKitLayer, FigmaKitPlan } from './types';

const title = (key: string) =>
  key
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
const layerKey = (name: string) =>
  name
    .replace(/^(?:💠|📱|🖥️) /, '')
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replaceAll(' ', '-')
    .toLowerCase();
const linkedKey = (layers: TokenLayerDefinitions, target: string) =>
  Object.keys(layers).find(
    (key) => parseComponentLayerReference(layers[key].extends) === `components.items.${target}`,
  );

function metadata(components: TokenComponentsSection, family: FigmaKitFamily) {
  const recipe = family.recipe;
  const local = components.items[recipe];
  const key = local ? recipe : layerKey(recipe);
  const shared = components.shared?.[key];
  const addon = key === 'input-addon-start' || key === 'input-addon-end';
  const base = local ?? shared;
  const shell = key.endsWith('-field') ? components.shared?.['field-shell'] : undefined;
  const category =
    base?.category ??
    (addon ? (components.items.input?.category ?? components.shared?.input?.category) : undefined);
  const figmaName =
    base?.layers.root?.figmaNaming?.trim() ??
    shared?.layers.root?.figmaNaming?.trim() ??
    (base || addon ? title(key) : `.${family.name}`);
  return {
    figmaName,
    category: componentCategoryReference(resolveComponentCategory(components, category).id),
    layers: { ...shell?.layers, ...base?.layers },
    inherited: shared?.layers,
  };
}

function describeLayer(
  layer: FigmaKitLayer,
  layers: TokenLayerDefinitions,
  masters: Map<string, FigmaKitFamily>,
  inherited?: TokenLayerDefinitions,
): FigmaKitLayer {
  const master = layer.source?.master ? masters.get(layer.source.master) : undefined;
  const key = master ? linkedKey(layers, master.recipe) : undefined;
  const canonical = layerKey(layer.name).replace(/^input-addon-(start|end)$/, 'addon-$1');
  const common = canonical.replace(/-(start|end)$/, '');
  const part = key ?? (layers[canonical] ? canonical : common);
  const figmaName =
    layers[part]?.figmaNaming?.trim() ??
    inherited?.[part]?.figmaNaming?.trim() ??
    master?.figmaName?.replace(/^\./, '');
  return {
    ...layer,
    ...(figmaName ? { figmaName } : {}),
    ...(layer.children
      ? {
          children: layer.children.map((child) => describeLayer(child, layers, masters, inherited)),
        }
      : {}),
  };
}

export function presentKit(plan: FigmaKitPlan, source: TokenComponentsSection): FigmaKitPlan {
  const components = migrateComponentCategories(source);
  const all = [...plan.families, ...(plan.dependencies ?? [])];
  const masters = new Map<string, FigmaKitFamily>();
  const descriptions = all.map((family) => {
    const { figmaName, category, layers, inherited } = metadata(components, family);
    const item = { ...family, figmaName, category };
    for (const variant of family.variants)
      if (variant.sourceId) masters.set(variant.sourceId, item);
    return { item, layers, inherited };
  });
  const rendered = descriptions.map(({ item, layers, inherited }) => ({
    ...item,
    variants: item.variants.map((v) => ({
      ...v,
      root: describeLayer(v.root, layers, masters, inherited),
    })),
  }));
  return {
    ...plan,
    categories: resolveComponentCategories(components),
    families: rendered.slice(0, plan.families.length),
    ...(plan.dependencies ? { dependencies: rendered.slice(plan.families.length) } : {}),
  };
}
