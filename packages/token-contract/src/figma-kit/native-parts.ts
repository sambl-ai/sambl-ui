import type { LayerBindings } from './bindings';
import type { FigmaKitFamily, FigmaKitLayer, FigmaKitVariant } from './types';

type PartStyle = LayerBindings & { textStyle?: string };
type Variant = FigmaKitVariant & { sourceId: string };

function applyPartLayer(layer: FigmaKitLayer, style: PartStyle): FigmaKitLayer {
  const source = { ...layer.source };
  const bindings = { ...layer.bindings };
  const ink = style.ink('content', 'label').fill;
  const icon = style.bind('icon');
  if (layer.kind === 'instance') {
    Object.assign(bindings, icon);
    if (ink && source.overrides)
      source.overrides = source.overrides.map(([path, fields]) => [
        path,
        fields.bindings
          ? { ...fields, bindings: { ...(fields.bindings as object), fills: ink } }
          : fields,
      ]);
  }
  if (layer.kind === 'text' && ink) bindings.fills = ink;
  if (layer.name === 'Content') Object.assign(bindings, style.bind('content'));
  if (layer.name === 'Label Wrapper') Object.assign(bindings, style.bind('label'));
  if (layer.name === 'Compensation Start' || layer.name === 'Compensation End')
    Object.assign(bindings, style.bind('compensation'));
  if (layer.name === 'Focus Ring') applyCorners(bindings, style.bind('focus-ring').cornerRadius);
  return {
    ...layer,
    bindings,
    source: layer.source ? { ...layer.source, ...source } : undefined,
    ...(layer.kind === 'text' && style.textStyle ? { textStyle: style.textStyle } : {}),
    ...(layer.children
      ? { children: layer.children.map((child) => applyPartLayer(child, style)) }
      : {}),
  };
}

type Bindings = FigmaKitLayer['bindings'];
function applyCorners(bindings: Bindings, radius: Bindings[string] | undefined) {
  if (!radius) return;
  for (const key of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) {
    if (bindings[key] && bindings[key].variableName !== 'radius/0') bindings[key] = radius;
  }
}

function rootLayer(template: FigmaKitLayer, style: PartStyle) {
  const root = applyPartLayer(template, style);
  const { cornerRadius, fill, stroke, strokeWeight, ...layout } = style.bind('root');
  const bindings = root.bindings;
  Object.assign(bindings, layout);
  applyCorners(bindings, cornerRadius);
  if (fill) bindings.fills = fill;
  else delete bindings.fills;
  if (stroke) bindings.strokes = stroke;
  else if (bindings.strokes?.variableName !== 'colors/border/transparent') delete bindings.strokes;
  if (strokeWeight)
    for (const key of [
      'strokeTopWeight',
      'strokeBottomWeight',
      'strokeLeftWeight',
      'strokeRightWeight',
    ]) {
      if (bindings[key]) bindings[key] = strokeWeight;
    }
  return root;
}

const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// The source captured the positions and the exact variants used by the parent.
// Other project states have deterministic recipe identities, never invented Figma IDs.
export function partVariants(
  family: FigmaKitFamily,
  rows: { axes: Record<string, string>; style: PartStyle }[],
) {
  const segment = family.recipe === 'segment';
  const expanded = new Map<string, FigmaKitVariant>();
  for (const { axes, style } of rows) {
    const selected = axes.selection === 'selected' ? 'True' : 'False';
    const templates = family.variants.filter((v) =>
      segment ? v.axes.Size === axes.size : v.axes['Is Selected'] === selected,
    );
    if (!templates.length) throw new Error(`Missing template for ${family.name} size ${axes.size}`);
    for (const v of templates) {
      const tuple = {
        ...v.axes,
        Size: axes.size,
        State: title(axes.interaction),
        'Is Selected': selected,
      };
      if (!segment) Object.assign(tuple, { Intent: title(axes.intent) });
      const id = JSON.stringify(tuple);
      const original = family.variants.find((t) => JSON.stringify(t.axes) === id);
      const variant: Variant = {
        sourceId: original?.sourceId ?? `recipe/${family.recipe}/${Object.values(tuple).join('/')}`,
        axes: tuple,
        root: rootLayer(v.root, style),
      };
      expanded.set(id, variant);
    }
  }
  // Keep the native default, independently of the canvas order.
  const order = new Set([
    ...family.variants.map((v) => JSON.stringify(v.axes)),
    ...expanded.keys(),
  ]);
  return [...order].flatMap((key) => expanded.get(key) ?? []);
}
