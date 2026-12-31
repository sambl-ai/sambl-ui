import type { TokenContractV1 } from '@sambl/token-contract';
import type { UiConfig, UiStyle } from '../../types';
import { contractTokenVariable } from '../token-css';

const linked = (contract: TokenContractV1 | undefined, path: string): string | undefined =>
  contract && contractTokenVariable(contract, path);

const ratio = (width: number, height: number): { root: UiStyle } => ({
  root: { width, aspectRatio: `${width} / ${height}` },
});

/** Structure only: every available color, spacing and dimension stays linked to the contract. */
export function createCompleteLayoutStructure(
  contract?: TokenContractV1,
): NonNullable<UiConfig['components']> {
  return {
    board: {
      base: {
        root: {
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          boxSizing: 'border-box',
          width: 320,
          padding: linked(contract, 'core.space.350'),
          borderRadius: linked(contract, 'core.radius.550'),
          backgroundColor: linked(contract, 'semantic.colors.overlay.neutral'),
        },
        items: {
          position: 'relative',
          width: '100%',
          minHeight: 100,
          display: 'flex',
          flexDirection: 'column',
        },
      },
    },
    shape: {
      base: {
        root: { position: 'relative', display: 'inline-block', width: 80, height: 80 },
        vector: {
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          backgroundColor: 'currentColor',
        },
      },
      defaultVariants: { shape: 'squircle' },
      variants: { shape: { squircle: {}, circle: {}, rectangle: {} } },
    },
    image: {
      base: {
        root: {
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          overflow: 'hidden',
        },
        image: { display: 'block', width: '100%', height: '100%', objectFit: 'cover' },
        fallback: {
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: linked(contract, 'semantic.colors.overlay.neutral'),
        },
      },
      defaultVariants: { aspectRatio: '1:1' },
      variants: {
        aspectRatio: {
          '1:1': ratio(180, 180),
          '2:3': ratio(180, 270),
          '3:2': ratio(270, 180),
          '16:9': ratio(320, 180),
          Custom: { root: { width: 240, height: 180 } },
        },
      },
    },
    skeleton: {
      base: {
        root: { position: 'relative', display: 'flex', width: 120, height: 40, overflow: 'hidden' },
        surface: {
          display: 'block',
          flex: '1 0 0',
          minWidth: 1,
          height: '100%',
          borderRadius: linked(contract, 'core.radius.300'),
          animation: 'samblSkeletonPulse 2s cubic-bezier(0.39, 0.57, 0.56, 1) infinite',
          '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
        },
      },
    },
  };
}
