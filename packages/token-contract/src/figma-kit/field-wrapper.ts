import type { TokenComponentsSection } from '../contracts';
import type { Variables } from './bindings';
import { originalFamilies } from './originals';
import type { FigmaKitFamily, FigmaKitVariant } from './types';

const recipe = 'field-shell';
const id = 'shared/field-shell';
const slot = 'Control';

// The project declares a shared field shell rather than another field recipe.
// Keep the source label and supporting properties. Only the control is replaceable.
function wrapperVariant(v: FigmaKitVariant): FigmaKitVariant {
  const { Size, State, 'Semantic State': validation } = v.axes;
  const axes = { Size, State, 'Semantic State': validation };
  const children = v.root.children?.map((child) => {
    if (child.kind !== 'instance' || !child.source) return child;
    const { width, height, layoutSizingHorizontal } = child.source;
    return {
      kind: 'slot' as const,
      name: slot,
      bindings: {},
      source: {
        width,
        height,
        layoutSizingHorizontal,
        layoutMode: 'VERTICAL',
        refs: { slotContentId: slot },
      },
    };
  });
  return { sourceId: `${id}/${Size}/${State}/${validation}`, axes, root: { ...v.root, children } };
}

export function fieldWrapper(
  components: TokenComponentsSection,
  fields: FigmaKitFamily[],
  variables: Variables,
): FigmaKitFamily | undefined {
  const shell = components.shared?.[recipe];
  if (!shell || !fields.length) return;
  // A password-only or search-only plan needs the same shell axes and property IDs.
  // Use the captured text template without adding TextField to the requested masters.
  const template =
    fields.find((f) => f.recipe === 'text-field') ??
    originalFamilies(['text-field'], variables, []).families[0];
  if (!template?.source) return;
  const variants = template.variants
    .filter(
      (v) =>
        Object.hasOwn(shell.size, v.axes.Size) &&
        v.axes['Is Filled'] === 'False' &&
        (v.axes.State === 'Default' || v.axes.State === 'Disabled'),
    )
    .map(wrapperVariant);
  if (!variants.length) return;
  return {
    name: 'FieldWrapper',
    recipe,
    variants,
    source: {
      id,
      requires: [],
      properties: {
        ...template.source.properties,
        [slot]: { type: 'SLOT', slotSettings: { stretchChildOnInsert: true, maxChildren: 1 } },
      },
    },
  };
}
