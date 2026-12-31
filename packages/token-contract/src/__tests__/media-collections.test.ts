import { describe, expect, it } from 'vitest';
import {
  createDefaultTokenContract,
  getMediaCollection,
  getPlatformCollection,
  migrateTokenContractComponentSizes,
  normalizeTokenContract,
  validateTokenContract,
} from '../index';

describe('media mode collections', () => {
  it('validates the starter platform bounds without altering Figma mode collections', () => {
    const contract = createDefaultTokenContract();
    expect(validateTokenContract(contract).valid).toBe(true);
    expect(contract.modeCollections['size-class'].media?.breakpoints.lg.platforms?.web).toEqual({
      minWidth: 800,
      maxWidth: 1199,
    });
  });

  it('normalizes legacy pixel strings on migration and compile without changing explicit units', () => {
    const legacy = createDefaultTokenContract();
    const breakpoint = legacy.modeCollections['size-class'].media?.breakpoints.sm;
    if (!breakpoint?.platforms?.web) throw new Error('Missing starter web breakpoint');
    breakpoint.platforms.web.minWidth = '360px';
    breakpoint.platforms.web.maxWidth = '599px';
    breakpoint.platforms.apple.minWidth = '23.4375rem';

    const migrated = migrateTokenContractComponentSizes(legacy).contract;
    const normalized = normalizeTokenContract(legacy);
    for (const contract of [migrated, normalized]) {
      expect(contract.modeCollections['size-class'].media?.breakpoints.sm.platforms?.web).toEqual({
        minWidth: 360,
        maxWidth: 599,
      });
      expect(
        contract.modeCollections['size-class'].media?.breakpoints.sm.platforms?.apple.minWidth,
      ).toBe('23.4375rem');
    }
    expect(breakpoint.platforms.web.minWidth).toBe('360px');
  });

  it('accepts an arbitrary collection name and independent platform overrides', () => {
    const contract = createDefaultTokenContract();
    delete contract.modeCollections['size-class'].role;
    contract.modeCollections.platform.role = 'platform';
    contract.modeCollections.viewport = {
      role: 'media',
      modes: ['compact', 'wide'],
      media: {
        breakpoints: {
          compact: { maxWidth: '39.99rem' },
          wide: { minWidth: '40rem', platforms: { web: { minWidth: '42rem' } } },
        },
      },
    };
    expect(validateTokenContract(contract).issues).toEqual([]);
  });

  it('requires one width unit across common and platform bounds in a media collection', () => {
    const contract = createDefaultTokenContract();
    delete contract.modeCollections['size-class'].role;
    contract.modeCollections.platform.role = 'platform';
    contract.modeCollections.viewport = {
      role: 'media',
      modes: ['compact', 'wide'],
      media: {
        breakpoints: {
          compact: {
            minWidth: '0rem',
            maxWidth: '39.99rem',
            platforms: { web: { minWidth: '0px' } },
          },
          wide: { minWidth: '40rem', platforms: { apple: { maxWidth: '80em' } } },
        },
      },
    };
    const paths = validateTokenContract(contract).issues.map((issue) => issue.path);
    expect(paths).toContain(
      'modeCollections.viewport.media.breakpoints.compact.platforms.web.minWidth',
    );
    expect(paths).toContain(
      'modeCollections.viewport.media.breakpoints.wide.platforms.apple.maxWidth',
    );
  });

  it('rejects invalid widths, unknown modes and unknown platforms', () => {
    const contract = createDefaultTokenContract();
    delete contract.modeCollections['size-class'].role;
    contract.modeCollections.platform.role = 'platform';
    contract.modeCollections.viewport = {
      role: 'media',
      modes: ['compact'],
      media: {
        breakpoints: {
          compact: {
            minWidth: '-1px',
            maxWidth: '500px',
            platforms: { desktop: { minWidth: '700px' } },
          },
          unknown: { minWidth: '800px' },
        },
      },
    };
    Object.assign(contract.modeCollections.viewport.media?.breakpoints.compact ?? {}, {
      unsupported: true,
    });
    const paths = validateTokenContract(contract).issues.map((issue) => issue.path);
    expect(paths).toContain('modeCollections.viewport.media.breakpoints.compact.minWidth');
    expect(paths).toContain('modeCollections.viewport.media.breakpoints.compact.unsupported');
    expect(paths).toContain('modeCollections.viewport.media.breakpoints.compact.platforms.desktop');
    expect(paths).toContain('modeCollections.viewport.media.breakpoints.unknown');
  });

  it('reserves core and semantic for built-in collections', () => {
    const contract = createDefaultTokenContract();
    contract.modeCollections.core = { modes: ['compact'], media: { breakpoints: {} } };
    contract.modeCollections.semantic = { modes: ['compact'] };
    const paths = validateTokenContract(contract).issues.map((issue) => issue.path);
    expect(paths).toContain('modeCollections.core');
    expect(paths).toContain('modeCollections.semantic');
  });
  it('uses numeric boundaries, including zero, and rejects multiple owners of a role', () => {
    const contract = createDefaultTokenContract();
    contract.modeCollections['size-class'] = {
      modes: ['small'],
      role: 'media',
      media: { breakpoints: { small: { minWidth: 0, maxWidth: 600 } } },
    };
    contract.modeCollections.platform.role = 'platform';
    expect(
      validateTokenContract(contract).issues.filter((issue) =>
        issue.path.startsWith('modeCollections'),
      ),
    ).toEqual([]);
    contract.modeCollections.extra = { modes: ['small'], role: 'media' };
    contract.modeCollections.devices = { modes: ['desktop'], role: 'platform' };
    const paths = validateTokenContract(contract).issues.map((issue) => issue.path);
    expect(paths).toContain('modeCollections.extra.role');
    expect(paths).toContain('modeCollections.devices.role');
  });

  it('keeps legacy inference separate from explicit roles and saved inactive media', () => {
    const contract = createDefaultTokenContract();
    for (const definition of Object.values(contract.modeCollections)) delete definition.role;
    expect(getMediaCollection(contract)).toBe('size-class');
    expect(getPlatformCollection(contract)).toBe('platform');
    contract.modeCollections.devices = { modes: ['desktop'], role: 'platform' };
    expect(getMediaCollection(contract)).toBeUndefined();
    expect(getPlatformCollection(contract)).toBe('devices');
    contract.modeCollections.viewport = {
      modes: ['wide'],
      role: 'media',
      media: { breakpoints: { wide: { minWidth: 0, platforms: { desktop: { minWidth: 1000 } } } } },
    };
    expect(validateTokenContract(contract).issues).toEqual([]);
    expect(getMediaCollection(contract)).toBe('viewport');
  });

  it('rejects two media collections in a legacy contract', () => {
    const contract = createDefaultTokenContract();
    for (const definition of Object.values(contract.modeCollections)) delete definition.role;
    contract.modeCollections.viewport = {
      modes: ['wide'],
      media: { breakpoints: { wide: { minWidth: 0 } } },
    };
    expect(validateTokenContract(contract).issues).toContainEqual(
      expect.objectContaining({ path: 'modeCollections.viewport.media' }),
    );
  });
  it('retains overrides for modes from an unassigned collection but rejects removed modes', () => {
    const contract = createDefaultTokenContract();
    delete contract.modeCollections.platform.role;
    contract.modeCollections['size-class'].role = 'media';
    contract.modeCollections.devices = { role: 'platform', modes: ['desktop'] };
    expect(validateTokenContract(contract).issues).toEqual([]);
    contract.modeCollections.platform.modes = ['apple', 'android'];
    expect(validateTokenContract(contract).issues).toContainEqual(
      expect.objectContaining({
        path: 'modeCollections.size-class.media.breakpoints.lg.platforms.web',
      }),
    );
  });
});
