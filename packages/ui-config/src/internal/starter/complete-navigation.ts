import type { TokenContractV1 } from '@sambl/token-contract';
import type { UiConfig } from '../../types';
import { contractTokenVariable } from '../token-css';
import { centeredIcon, iconDimensions } from './control-geometry';

const token = (contract: TokenContractV1 | undefined, path: string): string | undefined =>
  contract && contractTokenVariable(contract, path);

export const createCompleteNavigationStructure = (
  contract?: TokenContractV1,
): NonNullable<UiConfig['components']> => ({
  'accordion-button': {
    base: {
      root: {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box',
        minWidth: token(contract, 'components.items.button.size.200.root.min-size'),
        minHeight: token(contract, 'components.items.button.size.200.root.min-size'),
        borderRadius: token(contract, 'components.items.button.size.200.root.border-radius'),
        backgroundColor: token(
          contract,
          'components.items.button.theme.default.variants.variant=secondary|intent=neutral.root.background-color',
        ),
      },
      icon: {
        ...centeredIcon,
        ...iconDimensions(token(contract, 'components.items.button.size.200.icon.size')),
        '[data-state="open"] &': { transform: 'rotate(180deg)' },
      },
    },
  },
  dropdown: {
    base: {
      root: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        boxSizing: 'border-box',
        position: 'relative',
        width: '320px',
        padding: token(contract, 'core.space.200'),
        borderRadius: token(contract, 'core.radius.500'),
        backgroundColor: token(contract, 'semantic.colors.layer.floor-1'),
        boxShadow: token(contract, 'semantic.effect.shadow.500')
          ? `0 8px 16px ${token(contract, 'semantic.effect.shadow.500')}`
          : undefined,
        '&[data-sambl-pointer]:focus': { outline: 'none' },
        '&:not([data-sambl-pointer]):focus-visible': {
          outline: '2px solid currentColor',
          outlineOffset: '2px',
        },
        // Ark's deferred presence update must not let a pending pointer focus steal focus back.
        '&[data-state="closed"]': { display: 'none' },
      },
      items: { display: 'flex', flexDirection: 'column', alignItems: 'stretch', width: '100%' },
      'group-label': {
        display: 'block',
        padding: token(contract, 'core.space.200'),
        color: token(contract, 'semantic.colors.content.neutral-secondary'),
      },
    },
    typography: {
      'group-label': token(contract, 'semantic.typography.compact.200.accent.font-size')
        ? 'semantic.typography.compact.200.accent'
        : {},
    },
  },
  breadcrumb: {
    base: {
      separator: {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        '& > *': { display: 'inline-flex' },
      },
    },
  },
  'select-item': {
    base: {
      root: {
        cursor: 'pointer',
        '&[data-loading]': { cursor: 'wait' },
      },
      indicator: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center' },
    },
  },
  'select-custom-item': {
    base: {
      root: { display: 'flex', alignItems: 'center', cursor: 'pointer' },
    },
  },
});
