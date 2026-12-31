import { deepStrictEqual, notDeepStrictEqual } from 'node:assert';
import { createDefaultTokenContract } from '@sambl/token-contract';
import { unzipSync } from 'fflate';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  compileUiConfigArchive,
  compileUiConfigPlatforms,
  createUiConfigArchive,
  createUiConfigPlatformsArchive,
  type UiConfigPlatformCompilations,
} from '..';

const decodeDosTimestamp = (view: DataView, offset: number): number[] => {
  const time = view.getUint16(offset, true);
  const date = view.getUint16(offset + 2, true);
  return [
    1980 + (date >> 9),
    (date >> 5) & 15,
    date & 31,
    time >> 11,
    (time >> 5) & 63,
    (time & 31) * 2,
  ];
};

/** Check the actual ZIP metadata, including both copies readers may use when extracting. */
function timestamps(archive: Uint8Array) {
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  const end = archive.byteLength - 22; // These APIs do not emit an archive comment.
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  const count = view.getUint16(end + 10, true);
  let offset = view.getUint32(end + 16, true);
  const entries: Record<string, { central: number[]; local: number[] }> = {};
  for (let index = 0; index < count; index += 1) {
    expect(view.getUint32(offset, true)).toBe(0x02014b50);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const name = new TextDecoder().decode(archive.subarray(offset + 46, offset + 46 + nameLength));
    const localOffset = view.getUint32(offset + 42, true);
    expect(view.getUint32(localOffset, true)).toBe(0x04034b50);
    entries[name] = {
      central: decodeDosTimestamp(view, offset + 12),
      local: decodeDosTimestamp(view, localOffset + 10),
    };
    offset += 46 + nameLength + extraLength + commentLength;
  }
  expect(Object.keys(entries)).toEqual(Object.keys(unzipSync(archive)));
  return entries;
}

describe('archive file timestamps', () => {
  const contract = createDefaultTokenContract();
  let platforms: UiConfigPlatformCompilations;
  beforeAll(() => {
    platforms = compileUiConfigPlatforms(contract);
  });
  afterEach(() => vi.useRealTimers());

  const scenarios = [
    {
      name: 'runtime archive',
      create: () => createUiConfigArchive(platforms.web),
      paths: ['README.md', 'sambl/config.ts', 'sambl.css'],
    },
    {
      name: 'runtime archive with sources',
      create: () => createUiConfigArchive(platforms.web, { includeSources: true }),
      paths: ['README.md', 'source/contract.json', 'source/config.json', 'sambl/config.ts'],
    },
    {
      name: 'platform archive',
      create: () => createUiConfigPlatformsArchive(platforms),
      paths: [
        'README.md',
        'platforms.json',
        'platforms/web/config.ts',
        'platforms/apple/config.ts',
      ],
    },
    {
      name: 'platform archive with sources',
      create: () => createUiConfigPlatformsArchive(platforms, { includeSources: true }),
      paths: ['source/contract.json', 'source/config.json', 'platforms/android/config.ts'],
    },
    {
      name: 'compile-and-archive API',
      create: () => compileUiConfigArchive(contract),
      paths: [
        'README.md',
        'platforms.json',
        'platforms/web/config.ts',
        'platforms/apple/config.ts',
      ],
    },
  ];

  it.each(scenarios)(
    'uses one fresh modification time for every file in $name',
    ({ create, paths }) => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 9, 20, 18, 25, 37, 987));
      const first = create();
      const firstEntries = timestamps(first);
      expect(Object.keys(firstEntries)).toEqual(expect.arrayContaining(paths));
      for (const { central, local } of Object.values(firstEntries)) {
        // ZIP's local DOS modification time has two-second precision.
        expect(central).toEqual([2026, 10, 20, 18, 25, 36]);
        expect(local).toEqual(central);
      }

      vi.setSystemTime(new Date(2026, 9, 21, 0, 0, 3, 999));
      const second = create();
      for (const { central, local } of Object.values(timestamps(second))) {
        expect(central).toEqual([2026, 10, 21, 0, 0, 2]);
        expect(local).toEqual(central);
      }
      notDeepStrictEqual(second, first);
      deepStrictEqual(unzipSync(second), unzipSync(first));
    },
  );
});
