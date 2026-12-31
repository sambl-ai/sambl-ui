import type { UiCodeComponentReference } from '@sambl/token-contract/ui-code';

const shellArg = (value: string): string =>
  /^[A-Za-z0-9_./:=+-]+$/.test(value) ? value : `'${value.replaceAll("'", "'\\''")}'`;

export function referenceCommand({
  component,
  size,
  dimensions,
  props,
  partProps,
  selectablePartProps,
  parts,
  inputs,
}: {
  component: UiCodeComponentReference;
  size: string;
  dimensions: Record<string, string>;
  props: Record<string, string>;
  partProps: Record<string, Record<string, string>>;
  selectablePartProps: UiCodeComponentReference['partProps'];
  parts: string[];
  inputs: Record<string, string>;
}): string {
  const args = [
    'pnpm sambl-ui-gen code',
    shellArg(component.name),
    ...(component.section !== 'items' ? ['--section', component.section] : []),
    ...(size ? ['--size', shellArg(size)] : []),
    ...component.dimensionOrder.flatMap((axis) =>
      dimensions[axis] ? ['--set', shellArg(`${axis}=${dimensions[axis]}`)] : [],
    ),
    ...Object.keys(component.publicProps ?? {}).flatMap((key) =>
      props[key] ? ['--prop', shellArg(`${key}=${props[key]}`)] : [],
    ),
    ...Object.entries(selectablePartProps ?? {}).flatMap(([part, definitions]) =>
      Object.keys(definitions).flatMap((key) =>
        partProps[part]?.[key]
          ? ['--part-prop', shellArg(`${part}.${key}=${partProps[part][key]}`)]
          : [],
      ),
    ),
    ...Object.entries(inputs).flatMap(([key, value]) => ['--input', shellArg(`${key}=${value}`)]),
    ...parts.flatMap((part) => ['--part', shellArg(part)]),
  ];
  if (args.join(' ').length <= 96) return args.join(' ');
  const lines = [args.slice(0, 2).join(' ')];
  for (let i = 2; i < args.length; i += 2) lines.push(args.slice(i, i + 2).join(' '));
  return lines.join(' \\\n  ');
}
