import type { TokenContractV1 } from '@sambl/token-contract';
import type { UiConfig, UiSlotStyles, UiStyle } from '../../types';
import { contractTokenVariable } from '../token-css';

const token = (contract: TokenContractV1 | undefined, path: string): string | undefined =>
  contract && contractTokenVariable(contract, path);

const background = (contract: TokenContractV1 | undefined, path: string): UiStyle => {
  const value = token(contract, path);
  return value ? { backgroundColor: value } : {};
};

const selectRoot = (contract: TokenContractV1 | undefined): UiStyle => ({
  display: 'flex',
  alignItems: 'center',
  position: 'relative',
  cursor: 'pointer',
  overflow: 'hidden',
  padding: token(contract, 'core.space.200'),
  borderRadius: token(contract, 'core.radius.300'),
  '&[data-highlighted]': background(contract, 'semantic.colors.overlay.neutral'),
});

const snackbarIntentStyles = (
  contract: TokenContractV1 | undefined,
): Record<string, UiSlotStyles> => {
  const styles: Record<string, UiSlotStyles> = {};
  for (const intent of ['neutral', 'positive', 'warning', 'negative', 'info']) {
    const base = `components.items.snackbar.theme.default.variants.intent=${intent}.rich-icon`;
    const backgroundColor = token(contract, `${base}.background-color`);
    const color = token(contract, `${base}.content-color`);
    if (backgroundColor || color) {
      styles[intent] = {
        content: {
          '& > [data-sambl-root="rich-icon"]': {
            color,
            '& [data-sambl-rich-icon-surface]': { backgroundColor },
          },
        },
      };
    }
  }
  return styles;
};

export const createOverlayStructure = (
  contract?: TokenContractV1,
): NonNullable<UiConfig['components']> => ({
  'tooltip-content': {
    base: {
      root: { display: 'inline-flex', alignItems: 'center' },
      content: { display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap' },
      compensation: { display: 'block', alignSelf: 'stretch', flexShrink: 0 },
    },
    typography: {
      content: token(contract, 'semantic.typography.compact.200.default.font-size')
        ? 'semantic.typography.compact.200.default'
        : {},
    },
  },
  'select-item': {
    base: {
      root: selectRoot(contract),
      content: { flex: '1 0 0', minWidth: 0 },
      indicator: { flexShrink: 0 },
    },
  },
  'select-custom-item': {
    base: {
      root: selectRoot(contract),
      content: { flex: '1 0 0', minWidth: 0 },
    },
  },
  toast: {
    base: {
      root: {
        display: 'inline-flex',
        alignItems: 'center',
        boxSizing: 'border-box',
        borderStyle: 'solid',
        borderWidth: token(contract, 'core.stroke.100'),
        borderColor: token(contract, 'semantic.colors.border.neutral-tertiary'),
        boxShadow: token(contract, 'semantic.effect.shadow.500')
          ? `0 8px 16px ${token(contract, 'semantic.effect.shadow.500')}`
          : undefined,
        ...background(contract, 'semantic.colors.layer.floor-2'),
      },
      icon: { flexShrink: 0 },
      'label-wrapper': { display: 'inline-flex', alignItems: 'center', flexShrink: 0 },
      label: {
        margin: 0,
        whiteSpace: 'nowrap',
        ...{ color: token(contract, 'semantic.colors.content.neutral-primary') },
      },
      compensation: { display: 'block', alignSelf: 'stretch', flexShrink: 0 },
    },
    typography: {
      label: token(contract, 'semantic.typography.compact.300.accent.font-size')
        ? 'semantic.typography.compact.300.accent'
        : {},
    },
  },
  snackbar: {
    base: {
      root: {
        display: 'flex',
        alignItems: 'flex-start',
        position: 'relative',
        boxSizing: 'border-box',
        borderStyle: 'solid',
        borderWidth: token(contract, 'core.stroke.100'),
        borderColor: token(contract, 'semantic.colors.border.neutral-tertiary'),
        boxShadow: token(contract, 'semantic.effect.shadow.500')
          ? `0 8px 16px ${token(contract, 'semantic.effect.shadow.500')}`
          : undefined,
        ...background(contract, 'semantic.colors.layer.floor-2'),
      },
      content: { display: 'flex', alignItems: 'center', flex: '1 0 0', minWidth: 0 },
      message: {
        display: 'flex',
        flex: '1 0 0',
        minWidth: 0,
        flexDirection: 'column',
        alignItems: 'flex-start',
      },
      'text-list': { display: 'flex', flexDirection: 'column', minWidth: 0, width: '100%' },
      title: { margin: 0, width: '100%' },
      description: { margin: 0, width: '100%' },
      actions: { display: 'inline-flex', alignItems: 'center', flexShrink: 0 },
      'close-trigger': {
        position: 'absolute',
        top: token(contract, 'components.items.snackbar.size.base.root.padding-block'),
        right: token(contract, 'components.items.snackbar.size.base.root.padding-block'),
      },
    },
    propertyMap: { root: { 'default-width': 'width' } },
    typography: {
      title: token(contract, 'semantic.typography.compact.350.accent.font-size')
        ? 'semantic.typography.compact.350.accent'
        : {},
      description: token(contract, 'semantic.typography.compact.250.default.font-size')
        ? 'semantic.typography.compact.250.default'
        : {},
    },
    variants: { intent: snackbarIntentStyles(contract) },
  },
  'notification-provider': {
    base: {
      root: {
        position: 'fixed',
        boxSizing: 'border-box',
        maxWidth:
          'calc(100vw - var(--viewport-offset-left, 0px) - var(--viewport-offset-right, 0px))',
        '& > [data-sambl-root="snackbar"]': {
          maxWidth: `min(100%, ${token(contract, 'components.items.snackbar.size.base.root.max-width') ?? '100%'})`,
        },
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        pointerEvents: 'none',
        '&[data-side="bottom"]': { flexDirection: 'column-reverse' },
        '& > [data-scope="toast"][data-part="root"][data-stack]': {
          position: 'relative !important',
          top: 'auto !important',
          bottom: 'auto !important',
        },
      },
      notifications: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        pointerEvents: 'auto',
      },
    },
  },
});
