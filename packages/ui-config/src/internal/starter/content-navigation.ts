import type { TokenContractV1 } from '@sambl/token-contract';
import type { UiConfig, UiStyle } from '../../types';
import { contractTokenVariable } from '../token-css';
import { centeredIcon, figmaTextFeatures } from './control-geometry';

const exists = (contract: TokenContractV1 | undefined, path: string): boolean =>
  Boolean(contract && contractTokenVariable(contract, path));

// Give the link the label's foreground so an unstyled SVG inherits the selected state.
// Explicit icon colors still take precedence on the icon itself.
function tabItemForeground(contract?: TokenContractV1): UiStyle {
  const root: UiStyle = { color: 'inherit' };
  if (!contract) return root;
  for (const state of ['selected', 'unselected']) {
    const color = contractTokenVariable(
      contract,
      `components.items.tab-bar-item.states.selection=${state}.content.color`,
    );
    if (color) root[`&:where([data-state="${state}"])`] = { color };
  }
  return root;
}

const titleTypography = (contract: TokenContractV1 | undefined, recipe: string): UiStyle =>
  contract
    ? {
        fontFeatureSettings: figmaTextFeatures,
        ...Object.fromEntries(
          [
            ['fontFamily', 'font-family'],
            ['fontSize', 'font-size'],
            ['fontWeight', 'font-weight'],
            ['lineHeight', 'line-height'],
            ['letterSpacing', 'letter-spacing'],
          ].map(([property, token]) => [
            property,
            contractTokenVariable(
              contract,
              `semantic.typography.semantic.${recipe}.accent.${token}`,
            ),
          ]),
        ),
      }
    : {};

export const createNavigationStructure = (
  contract?: TokenContractV1,
): NonNullable<UiConfig['components']> => ({
  breadcrumbs: {
    base: {
      items: {
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        listStyle: 'none',
        margin: 0,
        padding: 0,
      },
    },
  },
  'nav-bar': {
    base: {
      root: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        minWidth: 0,
      },
      start: {
        display: 'inline-flex',
        alignItems: 'center',
        flexShrink: 0,
        gap: contract && contractTokenVariable(contract, 'core.space.300'),
      },
      center: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: '1 0 0',
        minWidth: 0,
        textAlign: 'center',
        '&[data-variant="default"]': titleTypography(contract, 'header-xs'),
        '&[data-variant="prominent"]': {
          ...titleTypography(contract, 'header-m'),
          justifyContent: 'flex-start',
          textAlign: 'start',
        },
      },
      end: {
        display: 'inline-flex',
        alignItems: 'center',
        flexShrink: 0,
        gap: contract && contractTokenVariable(contract, 'core.space.300'),
      },
    },
  },
  'tab-bar': {
    base: {
      root: { display: 'flex', flexDirection: 'column', alignItems: 'stretch', width: '100%' },
      groups: { display: 'flex', alignItems: 'center', width: '100%', overflow: 'hidden' },
    },
  },
  'tab-bar-group': {
    base: {
      root: {
        display: 'flex',
        alignItems: 'center',
        flex: '1 0 0',
        minWidth: 0,
        overflow: 'hidden',
      },
      items: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-around',
        width: '100%',
      },
    },
  },
  'tab-bar-item': {
    base: {
      root: {
        ...tabItemForeground(contract),
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        flex: '1 0 0',
        minWidth: 0,
        textDecoration: 'none',
        cursor: 'pointer',
      },
      content: {
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        minWidth: 0,
        maxWidth: '100%',
      },
      icon: centeredIcon,
    },
    typography: {
      content: exists(contract, 'semantic.typography.compact.200.accent.font-size')
        ? 'semantic.typography.compact.200.accent'
        : {},
    },
  },
  accordion: {
    base: {
      header: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        cursor: 'pointer',
      },
      content: { overflow: 'hidden' },
    },
  },
});
