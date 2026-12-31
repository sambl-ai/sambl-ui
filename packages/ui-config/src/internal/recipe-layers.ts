import type {
  createTokenValueResolver,
  TokenContractV1,
  TokenContractValidationIssue,
  TokenLeaf,
} from '@sambl/token-contract';
import type { UiComponentConfig, UiSlotStyles, UiStyle } from '../types';
import { isRecord, sortedEntries } from './json';
import { labelTypography } from './label-typography';
import { mergeStyle } from './state-style';
import { compileTokenStyle } from './style-values';
import { finalTokenType } from './token-type';

const tokenLeaf = (value: unknown): value is TokenLeaf =>
  isRecord(value) && typeof value.type === 'string' && 'value' in value;

const layoutVariables: Record<string, string> = {
  'col-number': '--sambl-grid-columns',
  gutter: '--sambl-grid-gutter',
  'margin-horizontal': '--sambl-grid-margin',
  'ignore-margin-horizontal': '--sambl-grid-bleed',
};

function compileLabel(
  contract: TokenContractV1,
  resolve: ReturnType<typeof createTokenValueResolver>,
  prefix: string,
  layer: string,
  properties: Record<string, unknown>,
  modeSelectors: Record<string, Record<string, string>>,
  diagnostics: TokenContractValidationIssue[],
) {
  const label = layer === 'label' && prefix.startsWith('components.shared.base-component.size.');
  if (
    label &&
    tokenLeaf(properties.style) &&
    tokenLeaf(properties.size) &&
    finalTokenType(properties.style) === 'string' &&
    finalTokenType(properties.size) === 'string'
  ) {
    return labelTypography(contract, resolve, `${prefix}.label`, modeSelectors, diagnostics);
  }

  return undefined;
}
function layoutProperty(prefix: string, layer: string, key: string) {
  return prefix === 'components.shared.main-layout.size.base' && layer === 'root'
    ? layoutVariables[key]
    : undefined;
}
const isLabelMetadata = (layer: string, property: string) =>
  layer === 'label' && (property === 'style' || property === 'size');
function applySlotStyle(target: UiStyle, selector: string | undefined, style: UiStyle) {
  if (!selector) return mergeStyle(target, style);
  target[selector] ??= {};
  mergeStyle(target[selector] as UiStyle, style);
}

export const layerStyles = (
  contract: TokenContractV1,
  resolve: ReturnType<typeof createTokenValueResolver>,
  branch: unknown,
  prefix: string,
  config: UiComponentConfig,
  modeSelectors: Record<string, Record<string, string>>,
  diagnostics: TokenContractValidationIssue[],
): UiSlotStyles => {
  const slots: UiSlotStyles = {};
  if (!isRecord(branch)) return slots;
  for (const [layer, properties] of sortedEntries(branch)) {
    if (layer === 'extends' || !isRecord(properties)) continue;
    const slot = config.slots?.[layer] ?? layer;
    const label = compileLabel(
      contract,
      resolve,
      prefix,
      layer,
      properties,
      modeSelectors,
      diagnostics,
    );
    if (label) slots[slot] = label;
    for (const [property, value] of sortedEntries(properties)) {
      if (!tokenLeaf(value)) continue;
      const path = `${prefix}.${layer}.${property}`;
      if (isLabelMetadata(layer, property)) {
        if (label) continue;
        diagnostics.push({
          code: 'SCHEMA_INVALID',
          path,
          message: 'Typography reference metadata requires an explicit typography recipe mapping',
          severity: 'warning',
        });
        continue;
      }
      const gridProperty = layoutProperty(prefix, layer, property);
      const cssProperty = config.propertyMap?.[layer]?.[property] ?? gridProperty ?? property;
      const compiled = compileTokenStyle(
        contract,
        resolve,
        path,
        cssProperty,
        value,
        modeSelectors,
      );
      diagnostics.push(...compiled.issues);
      slots[slot] ??= {};
      applySlotStyle(slots[slot], config.layerSelectors?.[layer], compiled.style);
    }
  }
  return slots;
};
