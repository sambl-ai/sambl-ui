import type { TokenContractV1 } from '@sambl/token-contract';
import type { UiComponentConfig, UiConfig, UiSlotStyles, UiStyle } from '../../types';
import { contractTokenVariable } from '../token-css';
import { figmaTextFeatures, iconDimensions } from './control-geometry';
import { controlTypography } from './control-typography';
import { addonIcon } from './editor-layers';

function addonSizes(
  contract: TokenContractV1 | undefined,
  component: 'input' | 'textarea',
): Record<string, UiSlotStyles> {
  if (!contract) return {};
  const variants: Record<string, UiSlotStyles> = {};
  for (const size of Object.keys(contract.components.items[component]?.size ?? {})) {
    const gap =
      contractTokenVariable(contract, `components.items.${component}.size.${size}.addon.gap`) ??
      contractTokenVariable(contract, `components.shared.input.size.${size}.addon.gap`) ??
      contractTokenVariable(contract, `components.shared.input.size.${size}.root.gap`);
    const iconSize =
      contractTokenVariable(contract, `components.items.${component}.size.${size}.icon.size`) ??
      contractTokenVariable(contract, `components.shared.input.size.${size}.icon.size`);
    variants[size] = {
      addon: {
        gap,
        [addonIcon]: iconDimensions(iconSize),
      },
    };
  }
  return variants;
}

function addonColors(contract: TokenContractV1 | undefined, editor: 'input' | 'textarea'): UiStyle {
  const stateColor = (state: string) =>
    contract &&
    (contractTokenVariable(contract, `components.items.${editor}.states.${state}.value.color`) ??
      contractTokenVariable(contract, `components.shared.input.states.${state}.value.color`));
  const invalid = `:is([data-invalid], :has(${editor}[aria-invalid="true"]))`;
  const interactions: Record<string, string> = {
    default: '',
    hover: ':is([data-hover], :hover)',
    focus: ':is([data-focus], :focus-within)',
    disabled: `:is([data-disabled], :has(${editor}:disabled))`,
  };
  const result: UiStyle = { color: stateColor('validation=valid') };
  for (const semantic of ['valid', 'error']) {
    for (const [state, interaction] of Object.entries(interactions)) {
      if (semantic === 'valid' && state === 'default') continue;
      const path = `validation=${semantic}${state === 'default' ? '' : `|interaction=${state}`}`;
      const selector = (semantic === 'error' ? invalid : '') + interaction;
      const color = stateColor(path);
      if (color) result[`[data-sambl-root="${editor}"]${selector} &`] = { color };
    }
  }
  return result;
}

function characterCountStructure(contract?: TokenContractV1): UiComponentConfig {
  return {
    typography: { root: 'semantic.typography.compact.250.default' },
    base: {
      root: {
        display: 'inline-flex',
        whiteSpace: 'nowrap',
        fontFeatureSettings: figmaTextFeatures,
        color:
          contract &&
          contractTokenVariable(
            contract,
            'components.shared.field-shell.states.validation=valid.helper.color',
          ),
        '&[data-invalid]': {
          color:
            contract &&
            contractTokenVariable(
              contract,
              'components.shared.field-shell.states.validation=error.error.color',
            ),
        },
      },
    },
  };
}

export function createCompleteFieldStructure(
  contract?: TokenContractV1,
): NonNullable<UiConfig['components']> {
  return {
    input: {
      variants: { size: addonSizes(contract, 'input') },
      typography: { addon: controlTypography(contract, 'input', 'default') },
      base: {
        addon: {
          display: 'inline-flex',
          alignItems: 'center',
          flexShrink: 0,
          whiteSpace: 'nowrap',
          fontFeatureSettings: figmaTextFeatures,
          ...addonColors(contract, 'input'),
        },
      },
    },
    textarea: {
      variants: { size: addonSizes(contract, 'textarea') },
      typography: { addon: controlTypography(contract, 'textarea', 'default') },
      base: {
        addon: {
          display: 'inline-flex',
          alignItems: 'center',
          alignSelf: 'flex-start',
          flexShrink: 0,
          whiteSpace: 'nowrap',
          fontFeatureSettings: figmaTextFeatures,
          ...addonColors(contract, 'textarea'),
        },
      },
    },
    'character-count': characterCountStructure(contract),
    'shared-field-shell': {
      base: {
        'label-row': {
          display: 'flex',
          alignItems: 'center',
          width: '100%',
          minWidth: 0,
          gap: '0.5em',
        },
        'label-end': {
          display: 'inline-flex',
          alignItems: 'center',
          flexShrink: 0,
          marginInlineStart: 'auto',
          minWidth: '1rem',
          minHeight: '1rem',
        },
        supporting: {
          display: 'flex',
          alignItems: 'center',
          width: '100%',
          minWidth: 0,
          gap: '0.5em',
        },
        'supporting-end': {
          display: 'inline-flex',
          alignItems: 'center',
          flexShrink: 0,
          marginInlineStart: 'auto',
          minWidth: '1rem',
          minHeight: '1rem',
        },
      },
    },
    'inline-input': {
      variants: {
        size: Object.fromEntries(
          Object.keys(contract?.components.items['inline-input']?.size ?? {}).map((size) => [
            size,
            { root: { '--sambl-inline-size': size } },
          ]),
        ),
      },
      base: {
        root: {
          verticalAlign: 'middle',
          '& [data-sambl-inline-control]': {
            minWidth: '1ch',
            maxWidth: '100%',
            padding: 0,
            boxSizing: 'border-box',
          },
          '& textarea[data-sambl-inline-control]': {
            resize: 'none',
            overflow: 'hidden',
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
          },
          '& [data-sambl-inline-prefix], & [data-sambl-inline-postfix]': {
            flexShrink: 0,
            whiteSpace: 'nowrap',
          },
        },
      },
    },
  };
}
