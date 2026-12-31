import { createDefaultTokenContract } from '@sambl/token-contract';
import { describe, expect, it } from 'vitest';
import { buildMediaConditions, mediaBoundsFor } from '../internal/media';

describe('media condition generation', () => {
  it('derives min and max conditions from starter contract values for each platform', () => {
    const contract = createDefaultTokenContract();
    expect(mediaBoundsFor(contract, 'size-class', 'lg', 'web')).toEqual({
      minWidth: '800px',
      maxWidth: '1199px',
    });
    expect(mediaBoundsFor(contract, 'size-class', 'lg', 'apple')).toEqual({
      minWidth: '1024px',
      maxWidth: '1365px',
    });
    const web = buildMediaConditions(contract, 'web');
    expect(web.conditions.modeSizeClassLg).toBe('@media (min-width: 800px)');
    expect(web.conditions.lg).toBe('@media (min-width: 800px)');
    expect(web.conditions.maxLg).toBe('@media (max-width: 1199px)');
    expect(web.selectors['size-class']?.lg).toBe('@media (min-width: 800px)');
    expect(buildMediaConditions(contract, 'apple').conditions.modeSizeClassLg).toBe(
      '@media (min-width: 1024px)',
    );
  });

  it('falls back to common bounds independently and ignores saved inactive media', () => {
    const contract = createDefaultTokenContract();
    delete contract.modeCollections['size-class'].role;
    contract.modeCollections.platform.role = 'platform';
    contract.modeCollections.viewport = {
      role: 'media',
      modes: ['sm', 'lg'],
      media: {
        breakpoints: {
          sm: { minWidth: '0px', maxWidth: '600px' },
          lg: { minWidth: '900px', maxWidth: '1200px', platforms: { web: { minWidth: '950px' } } },
        },
      },
    };
    const result = buildMediaConditions(contract);
    expect(result.conditions.modeViewportLg).toBe('@media (min-width: 950px)');
    expect(result.conditions.maxViewportLg).toBe('@media (max-width: 1200px)');
    expect(result.conditions.lg).toBe('@media (min-width: 950px)');
    expect(result.conditions.maxLg).toBe('@media (max-width: 1200px)');
    expect(result.conditions.modeSizeClassLg).toBeUndefined();
    expect(result.diagnostics).toEqual([]);
  });

  it('uses max-width as the mode selector when no min-width is defined', () => {
    const contract = createDefaultTokenContract();
    delete contract.modeCollections['size-class'].role;
    contract.modeCollections.platform.role = 'platform';
    contract.modeCollections.viewport = {
      role: 'media',
      modes: ['wide', 'narrow'],
      media: { breakpoints: { narrow: { maxWidth: '599px' } } },
    };
    const result = buildMediaConditions(contract);
    expect(result.selectors.viewport?.narrow).toBe('@media (max-width: 599px)');
    expect(result.conditions.maxViewportNarrow).toBe('@media (max-width: 599px)');
  });
  it('uses an explicit arbitrary platform collection and numeric zero bounds', () => {
    const contract = createDefaultTokenContract();
    delete contract.modeCollections['size-class'].role;
    delete contract.modeCollections.platform.role;
    contract.modeCollections.devices = { modes: ['desktop', 'mobile'], role: 'platform' };
    contract.modeCollections.viewport = {
      modes: ['wide'],
      role: 'media',
      media: {
        breakpoints: {
          wide: { minWidth: 0, maxWidth: 1000, platforms: { mobile: { minWidth: 600 } } },
        },
      },
    };
    expect(buildMediaConditions(contract).conditions.wide).toBe('@media (min-width: 0px)');
    expect(buildMediaConditions(contract, 'mobile').conditions.wide).toBe(
      '@media (min-width: 600px)',
    );
  });
  it('ignores saved overrides outside the selected platform collection', () => {
    const contract = createDefaultTokenContract();
    delete contract.modeCollections.platform.role;
    contract.modeCollections['size-class'].role = 'media';
    contract.modeCollections.devices = { role: 'platform', modes: ['desktop'] };
    const lg = contract.modeCollections['size-class'].media?.breakpoints.lg;
    if (!lg) throw new Error('Expected starter breakpoint');
    lg.minWidth = 600;
    lg.platforms = { web: { minWidth: 876 }, desktop: { minWidth: 940 } };
    expect(buildMediaConditions(contract).conditions.lg).toBe('@media (min-width: 940px)');
    expect(buildMediaConditions(contract, 'web').conditions.lg).toBe('@media (min-width: 600px)');
  });
});
