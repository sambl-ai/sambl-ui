import { getMediaCollection, type TokenContractV1 } from '@sambl/token-contract';
import type { UiConfig, UiSlotStyles } from '../../types';
import { mediaBoundsFor } from '../media';
import { contractTokenVariable } from '../token-css';
import { modeConditionName } from '../tokens';

export function createDialogStructure(
  contract?: TokenContractV1,
): NonNullable<UiConfig['components']> {
  const token = (path: string) => contract && contractTokenVariable(contract, path);
  const media = contract && getMediaCollection(contract);
  // The smallest size class uses the bottom sheet. Larger classes center the popup.
  const centered =
    contract && media
      ? Object.fromEntries(
          contract.modeCollections[media].modes
            .slice(1)
            .filter((mode) => mediaBoundsFor(contract, media, mode)?.minWidth)
            .map((mode) => [`_${modeConditionName(media, mode)}`, { justifyContent: 'center' }]),
        )
      : {};
  const common: UiSlotStyles = {
    backdrop: {
      position: 'fixed',
      inset: 0,
      backgroundColor: token(
        'components.shared.dialog-surface.theme.default.base.root.background-color',
      ),
      '&[hidden]': { display: 'none' },
    },
    surface: {
      display: 'flex',
      flexDirection: 'column',
      width: '100%',
      minHeight: 0,
      overflow: 'hidden',
      outline: 'none',
      pointerEvents: 'auto',
      backgroundColor: token(
        'components.shared.dialog-surface.theme.default.base.surface.background-color',
      ),
      color: token('semantic.colors.content.neutral-primary'),
    },
    header: {
      display: 'flex',
      alignItems: 'center',
      flexShrink: 0,
      paddingTop: token('core.space.300'),
      paddingBottom: token('core.space.200'),
      paddingInline: token('core.space.400'),
      gap: token('core.space.350'),
    },
    title: {
      flex: 1,
      minWidth: 0,
      minHeight: '44px',
      display: 'flex',
      alignItems: 'center',
      margin: 0,
    },
    body: { minHeight: 0, overflowY: 'auto', paddingInline: token('core.space.400') },
    footer: {
      display: 'flex',
      flexShrink: 0,
      gap: token('core.space.200'),
      padding: token('core.space.200'),
      '& > button': { flex: 1 },
    },
    description: { margin: 0 },
  };
  const typography = {
    title: 'semantic.typography.semantic.header-m.accent',
    description: 'semantic.typography.semantic.paragraph-m.default',
  };
  return {
    modal: {
      typography,
      base: {
        ...common,
        viewport: {
          position: 'fixed',
          pointerEvents: 'none',
          inset: 0,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          '&[hidden]': { display: 'none' },
        },
        surface: { ...common.surface, height: '100%', maxWidth: '767px' },
        body: { ...common.body, flex: 1 },
        footer: {
          ...common.footer,
          paddingBottom: `max(${token('core.space.200') ?? '0px'}, env(safe-area-inset-bottom))`,
        },
      },
    },
    popup: {
      typography,
      base: {
        ...common,
        viewport: {
          position: 'fixed',
          pointerEvents: 'none',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-end',
          paddingBottom: token('core.space.200'),
          ...centered,
          '&[hidden]': { display: 'none' },
        },
        surface: { ...common.surface, maxWidth: '600px', maxHeight: '80%' },
      },
    },
    fullscreen: {
      typography,
      base: {
        ...common,
        positioner: {
          position: 'fixed',
          inset: 0,
          display: 'flex',
          alignItems: 'stretch',
          justifyContent: 'stretch',
          zIndex: 1400,
        },
        surface: {
          ...common.surface,
          width: '100vw',
          height: '100dvh',
          backgroundColor: token('semantic.colors.layer.floor-1'),
        },
        body: { ...common.body, flex: '1 1 auto' },
        close: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          width: token('core.size.300'),
          height: token('core.size.300'),
          padding: 0,
          border: 0,
          borderRadius: token('core.radius.300'),
          backgroundColor: token('semantic.colors.overlay.neutral'),
          cursor: 'pointer',
        },
      },
    },
    tooltip: {
      base: {
        surface: {
          '--arrow-size': token('core.size.40'),
          '--arrow-background': token('semantic.colors.layer.floor-2'),
          '& [data-part="arrow-tip"]': {
            borderTop: '1px solid',
            borderLeft: '1px solid',
            borderColor: token('semantic.colors.border.neutral-tertiary'),
          },
          display: 'flex',
          alignItems: 'center',
          borderStyle: 'solid',
          backgroundColor: token('semantic.colors.layer.floor-2'),
          borderColor: token('semantic.colors.border.neutral-tertiary'),
          color: token('semantic.colors.content.neutral-primary'),
        },
      },
    },
  };
}
