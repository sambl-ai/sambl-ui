import { isRecord } from '../internal/json';
import { isTokenLeaf } from '../internal/tokens';

const recordPaths = (
  source: unknown,
  oldPath: string,
  newPath: string,
  paths: Record<string, string>,
): void => {
  paths[oldPath] = newPath;
  if (!isRecord(source) || isTokenLeaf(source)) return;
  for (const [key, value] of Object.entries(source)) {
    recordPaths(value, `${oldPath}.${key}`, `${newPath}.${key}`, paths);
  }
};

const renameSelectors = (
  source: Record<string, unknown>,
  prefix: string,
  paths: Record<string, string>,
): void => {
  for (const [selector, value] of Object.entries(source)) {
    const renamed = selector.replace(/(^|\|)style=/g, '$1variant=');
    if (renamed === selector) continue;
    if (Object.hasOwn(source, renamed))
      throw new Error(`Semantic Text variant migration collision at ${prefix}.${renamed}`);
    source[renamed] = value;
    delete source[selector];
    recordPaths(value, `${prefix}.${selector}`, `${prefix}.${renamed}`, paths);
  }
};

/** The accepted rename changes only Semantic Text's public axis, never label/style metadata. */
export const migrateSemanticTextVariant = (
  component: Record<string, unknown>,
  prefix: string,
  paths: Record<string, string>,
): void => {
  const dimensions = component.dimensions;
  if (!isRecord(dimensions) || !Object.hasOwn(dimensions, 'style')) return;
  if (Object.hasOwn(dimensions, 'variant'))
    throw new Error(`Semantic Text variant migration collision at ${prefix}.dimensions.variant`);
  dimensions.variant = dimensions.style;
  delete dimensions.style;
  if (Array.isArray(component.dimensionOrder))
    component.dimensionOrder = component.dimensionOrder.map((axis) =>
      axis === 'style' ? 'variant' : axis,
    );
  if (isRecord(component.states)) renameSelectors(component.states, `${prefix}.states`, paths);
  if (!isRecord(component.theme)) return;
  for (const [name, theme] of Object.entries(component.theme)) {
    if (isRecord(theme) && isRecord(theme.variants))
      renameSelectors(theme.variants, `${prefix}.theme.${name}.variants`, paths);
  }
};
