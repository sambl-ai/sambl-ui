import type { TokenContractV1 } from '@sambl/token-contract';
import type { UiConfig, UiStyle } from '../../types';
import { contractTokenVariable } from '../token-css';
import { createCellStructure } from './content-cell';
import { createNavigationStructure } from './content-navigation';
import { createOverlayStructure } from './content-overlays';
import {
  badgeTypography,
  listItemTypography,
  markdownTagStyles,
  pimpleTypography,
  semanticTextTypography,
} from './content-typography';
import { centeredIcon } from './control-geometry';

const color = (contract: TokenContractV1 | undefined, path: string): UiStyle => {
  const value = contract && contractTokenVariable(contract, path);
  return value ? { color: value } : {};
};

const background = (contract: TokenContractV1 | undefined, path: string): UiStyle => {
  const value = contract && contractTokenVariable(contract, path);
  return value ? { backgroundColor: value } : {};
};

const pimpleSizeStyles = () => {
  const sizes: Record<string, { root: UiStyle; label: UiStyle }> = {};
  for (const size of ['200', '300', '400', '500', '600', '700']) {
    sizes[size] = {
      root: {},
      label: size === '200' ? { display: 'none' } : { display: 'block' },
    };
  }
  return sizes;
};

const separatorSizeStyles = (contract: TokenContractV1 | undefined) => {
  const sizes: Record<string, { root: UiStyle }> = {};
  for (const size of ['100', '200', '400']) {
    const value =
      contract &&
      contractTokenVariable(contract, `components.items.separator.size.${size}.root.size`);
    if (!value) continue;
    sizes[size] = {
      root: {
        height: value,
        '&[data-direction="vertical"]': { width: value, height: '100%' },
      },
    };
  }
  return sizes;
};

export const createContentStructure = (
  contract?: TokenContractV1,
): NonNullable<UiConfig['components']> => ({
  pimple: {
    base: {
      root: {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box',
      },
      label: {
        flex: '1 0 0',
        minWidth: 0,
        textAlign: 'center',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      },
    },
    typography: { label: pimpleTypography(contract) },
    variants: { size: pimpleSizeStyles() },
  },
  loader: {
    base: {
      root: {
        display: 'inline-block',
        position: 'relative',
        width: contract && contractTokenVariable(contract, 'core.size.250'),
        height: contract && contractTokenVariable(contract, 'core.size.250'),
        overflow: 'hidden',
      },
      track: {
        position: 'absolute',
        inset: 0,
        display: 'block',
        '& > svg': {
          display: 'block',
          width: '100%',
          height: '100%',
          '--sambl-loader-stroke-width':
            contract &&
            contractTokenVariable(contract, 'components.items.loader.size.base.track.border-width'),
          strokeWidth: 'var(--sambl-loader-stroke-width)',
        },
      },
      indicator: {
        position: 'absolute',
        inset: 0,
        display: 'block',
        border: 0,
        '& > svg': {
          display: 'block',
          width: '100%',
          height: '100%',
          '--sambl-loader-stroke-width':
            contract &&
            contractTokenVariable(
              contract,
              'components.items.loader.size.base.indicator.border-width',
            ),
          strokeWidth: 'var(--sambl-loader-stroke-width)',
          transformOrigin: 'center',
          animation: 'samblSpin 1200ms cubic-bezier(0.1, 0.4, 0.6, 0.9) infinite',
        },
        '@media (prefers-reduced-motion: reduce)': {
          '& > svg': { animation: 'none' },
        },
      },
    },
  },
  'semantic-text': {
    base: {
      root: {
        margin: 0,
        minWidth: 0,
        overflowWrap: 'anywhere',
        ...color(contract, 'semantic.colors.content.neutral-primary'),
      },
    },
    typography: { root: semanticTextTypography(contract) },
    typographyAxis: 'variant',
  },
  markdown: {
    base: { root: { margin: 0, ...color(contract, 'semantic.colors.content.neutral-primary') } },
    variants: { tag: markdownTagStyles(contract) },
  },
  separator: {
    base: {
      root: {
        display: 'block',
        flexShrink: 0,
        boxSizing: 'border-box',
        width: '100%',
        border: 0,
        margin: 0,
        ...background(contract, 'semantic.colors.border.neutral-secondary'),
      },
    },
    propertyMap: { root: { size: 'height' } },
    variants: { size: separatorSizeStyles(contract) },
  },
  'rich-icon': {
    base: {
      root: {
        display: 'inline-flex',
        position: 'relative',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        overflow: 'visible',
        '& > [data-sambl-rich-icon-surface]': {
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          ...background(contract, 'semantic.colors.overlay.neutral'),
        },
        '& > [data-sambl-rich-icon-surface], & > .rich-icon__masked-content, & > .rich-icon__image, & > .rich-icon__slot':
          {
            maskImage: 'var(--sambl-rich-icon-mask)',
            maskSize: '100% 100%',
            maskRepeat: 'no-repeat',
          },
      },
      'masked-content': {
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      },
      image: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' },
      slot: {
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      },
      icon: {
        position: 'relative',
        ...centeredIcon,
      },
      stroke: {
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        background: 'none',
        fill: 'none',
        stroke: 'inherit',
        strokeWidth: 'inherit',
        overflow: 'visible',
      },
    },
  },
  badge: {
    base: {
      root: {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box',
        borderStyle: 'solid',
      },
      content: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center' },
      label: { display: 'inline-flex', whiteSpace: 'nowrap', textAlign: 'center' },
      icon: centeredIcon,
      compensation: { display: 'block', alignSelf: 'stretch', flexShrink: 0 },
    },
    typography: { label: badgeTypography(contract) },
  },
  'list-item': {
    base: {
      root: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', minWidth: 0 },
      'title-content': {
        display: 'flex',
        alignItems: 'center',
        flex: '1 0 0',
        minWidth: 0,
        overflow: 'hidden',
      },
      title: {
        flex: '1 0 0',
        minWidth: 0,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      },
      'value-content': { display: 'flex', alignItems: 'center', flexShrink: 0 },
      value: { whiteSpace: 'nowrap' },
    },
    typography: listItemTypography(contract),
  },
  breadcrumb: {
    base: {
      root: {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
      },
      content: {
        display: 'inline-flex',
        alignItems: 'center',
        position: 'relative',
        textDecoration: 'none',
        '&:focus-visible': {
          outline: '2px solid currentColor',
          outlineOffset: '2px',
          borderRadius:
            contract &&
            contractTokenVariable(
              contract,
              'components.items.breadcrumb.size.base.focus-ring.border-radius',
            ),
        },
      },
    },
    typography: {
      content:
        contract &&
        contractTokenVariable(contract, 'semantic.typography.compact.300.accent.font-size')
          ? 'semantic.typography.compact.300.accent'
          : {},
    },
  },
  ...createOverlayStructure(contract),
  ...createNavigationStructure(contract),
  ...createCellStructure(contract),
});
