import type { TokenContractV1 } from './contracts';
import { getTokenAtPath } from './internal/tokens';

type TextStyle = 'accent' | 'default';

// Components own these recipes; equal geometry does not imply equal typography.
const componentTextSizes: Record<string, Record<string, string>> = {
  segment: { '400': '200', '500': '250', '600': '300', '700': '350' },
  chip: { '200': '200', '300': '200', '400': '250', '500': '300', '600': '350', '700': '350' },
};

/** Resolve the Figma Base Component label references without baking a font into the kit. */
export function controlTypography(
  contract: TokenContractV1 | undefined,
  componentName: string,
  textStyle: TextStyle,
): Record<string, string> {
  if (!contract) return {};
  const component = contract.components.items[componentName];
  const result: Record<string, string> = {};
  for (const size of Object.keys(component?.size ?? {})) {
    const base = `components.shared.base-component.size.${size}.label`;
    const family = getTokenAtPath(contract, `${base}.style`)?.value;
    const textSize =
      componentTextSizes[componentName]?.[size] ?? getTokenAtPath(contract, `${base}.size`)?.value;
    if (typeof family !== 'string' || typeof textSize !== 'string') continue;
    const path = `semantic.typography.${family}.${textSize}.${textStyle}`;
    if (getTokenAtPath(contract, `${path}.font-size`)) result[size] = path;
  }
  return result;
}

/** Inline Input uses the display scale at its two largest sizes in the source file. */
export function inlineInputTypography(contract: TokenContractV1 | undefined) {
  const bySize = {
    '400': 'semantic.typography.compact.250.default',
    '500': 'semantic.typography.compact.300.default',
    '600': 'semantic.typography.compact.350.default',
    '700': 'semantic.typography.compact.400.default',
    '800': 'semantic.typography.display.450.default',
    '900': 'semantic.typography.display.500.default',
  };
  if (!contract) return {};
  return Object.fromEntries(
    Object.entries(bySize).filter(
      ([size, path]) =>
        Object.hasOwn(contract.components.items['inline-input']?.size ?? {}, size) &&
        Boolean(getTokenAtPath(contract, `${path}.font-size`)),
    ),
  );
}
