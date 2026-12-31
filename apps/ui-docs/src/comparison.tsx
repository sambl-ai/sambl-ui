import {
  runUiCode,
  type UiCodeComponentReference,
  type UiCodeReferenceSnapshot,
} from '@sambl/token-contract/ui-code';
import { Flex, Typography } from '@sambl/ui';
import type { PreviewSelection } from './preview-selection';
import { PartControl } from './reference-controls';
import { titleCase } from './reference-format';

export type Axes = Record<string, string[]>;
export type ComparisonRow = {
  label: string;
  selection: PreviewSelection;
  choose: () => void;
  moduleKey: string;
};
export function visualAxes(component: UiCodeComponentReference): Axes {
  const choices = {
    size: component.sizes,
    ...component.dimensionValues,
    ...Object.fromEntries(
      Object.entries(component.publicProps ?? {})
        .filter(([, v]) => !v.type)
        .map(([k, v]) => [k, [...v.values]]),
    ),
  };
  return Object.fromEntries(Object.entries(choices).filter(([, values]) => values.length > 1));
}
export function comparisonRows({
  component,
  reference,
  axes,
  selected,
  base,
  moduleKey,
  defaults,
  accept,
  images,
  settings,
}: {
  settings: {
    props: Record<string, string>;
    partProps: Record<string, Record<string, string>>;
    parts: string[];
    inputs: Record<string, string>;
  };
  component: UiCodeComponentReference;
  reference: UiCodeReferenceSnapshot;
  axes: Axes;
  selected: string[];
  base: PreviewSelection;
  moduleKey: string;
  defaults: Record<string, string>;
  accept: (values: Record<string, string>) => void;
  images: { src: string; alt: string };
}): ComparisonRow[] {
  if (!selected.length) return [];
  let combinations: Record<string, string>[] = [{}];
  for (const axis of selected) {
    if (!axes[axis] || axes[axis].length * combinations.length > 256) return [];
    combinations = combinations.flatMap((row) =>
      axes[axis].map((value) => ({ ...row, [axis]: value })),
    );
  }
  return combinations.flatMap((values) => {
    const rootProps = { ...base.rootProps, ...values };
    const dimensions = Object.fromEntries(
      component.dimensionOrder.flatMap((key) => {
        const value = rootProps[key] ?? defaults[key];
        return typeof value === 'string' ? [[key, value]] : [];
      }),
    );
    const tag = values.tag;
    const props = {
      ...settings.props,
      ...Object.fromEntries(
        Object.entries(values).filter(
          ([axis]) => axis !== 'size' && !component.dimensions.includes(axis),
        ),
      ),
    };
    const check = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: component.name,
        section: component.section,
        selection: {
          dimensions,
          size: typeof rootProps.size === 'string' ? rootProps.size : undefined,
          props,
          parts: settings.parts,
          partProps: settings.partProps,
          inputs: tag === 'image' || component.name === 'image' ? images : settings.inputs,
        },
      },
      reference,
    );
    if (!check.ok) return [];
    if (tag) delete rootProps.tag;
    const key = tag ? `${component.section}:${component.name}:tag-${tag}` : moduleKey;
    return [
      {
        label: Object.entries(values)
          .map(([key, value]) => `${titleCase(key)} ${value}`)
          .join(' · '),
        selection: { ...base, rootProps, mediaProps: tag === 'image' ? images : base.mediaProps },
        choose: () => accept(values),
        moduleKey: key,
      },
    ];
  });
}
export function CompareControls({
  axes,
  selected,
  change,
  count,
}: {
  axes: Axes;
  selected: string[];
  change: (axes: string[]) => void;
  count: number;
}) {
  return (
    <Flex className="ui-compare-settings" gap="12px" flexWrap="wrap" alignItems="center">
      {Object.keys(axes).map((axis) => (
        <PartControl
          key={axis}
          part={`All ${axis} values`}
          checked={selected.includes(axis)}
          onChange={(checked) =>
            change(checked ? [...selected, axis] : selected.filter((key) => key !== axis))
          }
        />
      ))}
      <Typography preset="compact.200.default">
        {count
          ? `${count} examples · Choose one to edit its code`
          : 'No valid set. Select axes or narrow the comparison to 256 examples.'}
      </Typography>
    </Flex>
  );
}
