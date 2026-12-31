import { describe, expect, it } from 'vitest';
import {
  compileTokenContractPreview,
  createDefaultTokenContract,
  type TokenCompileVariablePlan,
  type TokenVariableValue,
} from '..';
import excludedCellVariables from './fixtures/current-figma-cell-service-variables.json' with {
  type: 'json',
};
import nativeProjection from './fixtures/current-figma-native-projection.json' with {
  type: 'json',
};
import compiledProjection from './fixtures/starter-library-projection.json' with { type: 'json' };

const normalizeValue = (value: TokenVariableValue) => {
  if (typeof value !== 'object' || value === null) return value;
  if (value.type === 'alias') return { alias: `${value.collectionName}::${value.ref}` };
  return {
    r: Math.fround(value.r),
    g: Math.fround(value.g),
    b: Math.fround(value.b),
    a: Math.fround(value.a ?? 1),
  };
};

const toProjection = (plan: TokenCompileVariablePlan) => [
  plan.collectionName,
  plan.variableName,
  plan.resolvedType,
  Object.fromEntries(
    Object.entries(plan.valuesByMode).map(([mode, value]) => [mode, normalizeValue(value)]),
  ),
  // Figma exposes this default for Boolean variables, but does not allow writing their scopes.
  plan.resolvedType === 'BOOLEAN' ? ['ALL_SCOPES'] : [...plan.scopes].sort(),
];

const byName = (left: unknown[], right: unknown[]) =>
  `${left[0]}::${left[1]}`.localeCompare(`${right[0]}::${right[1]}`);

const changedGroup = (name: string): string => {
  if (name.startsWith('palette/')) return 'palette';
  if (name.startsWith('colors/')) return 'colors';
  if (name.startsWith('shared-components/')) return name.split('/')[1] ?? 'unexpected';
  if (name.startsWith('components/chip/')) return 'chip';
  if (name.startsWith('components/switch/size/')) return 'switch';
  return 'unexpected';
};

describe('starter contract against the native export and accepted 2026-10-20 handoff', () => {
  it('preserves historical variables and tracks the accepted changes and editor addons', () => {
    const contract = createDefaultTokenContract();
    const preview = compileTokenContractPreview({ contract });
    expect(preview.diagnostics).toEqual([]);
    const projection = (preview.plan.variablesPlan ?? []).map(toProjection).sort(byName);
    expect(projection).toHaveLength(2418);
    const historicalByName = new Map(
      compiledProjection.map((entry) => [`${entry[0]}::${entry[1]}`, entry]),
    );
    const changedByGroup: Record<string, number> = {};
    const changedScopes: Record<string, unknown> = {};
    const retainedHistoricalNames = new Set<string>();
    const inputAddons: string[] = [];
    let additions = 0;
    let renames = 0;
    for (const entry of projection) {
      const name = String(entry[1]);
      const historicalName = name.replace(
        /^((?:shared-)?components\/semantic-text\/variants\/)variant\//,
        '$1style/',
      );
      if (name !== historicalName) renames += 1;
      const historical = historicalByName.get(`${entry[0]}::${historicalName}`);
      if (
        !historical &&
        /^(shared-)?components\/(?:input|textarea)\/size\/\d+\/addon\/gap$/.test(name)
      ) {
        inputAddons.push(name);
        continue;
      }
      if (!historical) {
        expect(name).toMatch(/^palette\/[^/]+\/\d+\/\d+$/);
        additions += 1;
        continue;
      }
      retainedHistoricalNames.add(`${entry[0]}::${historicalName}`);
      expect([entry[0], entry[2]]).toEqual([historical[0], historical[2]]);
      if (JSON.stringify(entry[4]) !== JSON.stringify(historical[4])) {
        changedScopes[`${entry[0]}::${name}`] = entry[4];
      }
      const currentValues = JSON.stringify(entry[3]).replaceAll(
        '/semantic-text/variants/variant/',
        '/semantic-text/variants/style/',
      );
      if (currentValues === JSON.stringify(historical[3])) continue;
      const group = changedGroup(name);
      changedByGroup[group ?? 'unexpected'] = (changedByGroup[group ?? 'unexpected'] ?? 0) + 1;
    }
    const removedHistorical = [...historicalByName.keys()].filter(
      (name) => !retainedHistoricalNames.has(name),
    );
    expect(removedHistorical).toHaveLength(55);
    expect(removedHistorical.every((name) => /^theme::palette\/[^/]+\/\d+\/\d+$/.test(name))).toBe(
      true,
    );
    expect(inputAddons.sort()).toEqual(
      ['components/input', 'components/textarea', 'shared-components/input'].flatMap((prefix) =>
        ['400', '500', '600'].map((size) => `${prefix}/size/${size}/addon/gap`),
      ),
    );
    expect(additions).toBe(77);
    expect(renames).toBe(64);
    // These seven native overrides are owned by the Figma apply target now.
    expect(changedScopes).toEqual({
      'platform::name': [],
      'size-class::name': [],
      'theme::name': [],
      'theme::effect/shadow/100': [],
      'theme::effect/shadow/500': [],
      'theme::effect/shadow/900': [],
      'theme::colors/border/transparent': ['SHAPE_FILL', 'STROKE_COLOR'],
    });
    expect(changedByGroup).toEqual({
      palette: 76,
      colors: 64,
      'tone-surface': 69,
      'progress-surface': 23,
      control: 1,
      input: 8,
      'field-shell': 3,
      'selection-control': 1,
      chip: 2,
      switch: 3,
    });

    for (const [key, color] of [
      ['field-shell/variants/base/states/validation/error/error', 'negroni-primary'],
      [
        'field-shell/variants/base/states/validation/valid/interaction/disabled/helper',
        'neutral-secondary',
      ],
      [
        'field-shell/variants/base/states/validation/error/interaction/disabled/error',
        'negroni-primary',
      ],
      ['input/variants/base/states/validation/error/value', 'neutral-primary'],
      ['input/variants/base/states/validation/error/interaction/hover/value', 'neutral-primary'],
    ]) {
      const alias = `theme::colors/content/${color}`;
      expect(projection.find((row) => row[1] === `shared-components/${key}/color`)?.[3]).toEqual({
        light: { alias },
        dark: { alias },
      });
    }
    const excludedNames = new Set(excludedCellVariables.map((entry) => entry.name));
    expect(excludedNames.size).toBe(7);
    expect([...excludedNames].sort()).toEqual([
      'shared-components/cell/size/lg/variants/addon-size/lg/layers/addon-wrapper/min-height',
      'shared-components/cell/size/lg/variants/addon-size/md/layers/addon-wrapper/min-height',
      'shared-components/cell/size/lg/variants/addon-size/sm/layers/addon-wrapper/min-height',
      'shared-components/cell/size/md/variants/addon-size/lg/layers/addon-wrapper/min-height',
      'shared-components/cell/size/md/variants/addon-size/md/layers/addon-wrapper/min-height',
      'shared-components/cell/size/md/variants/addon-size/sm/layers/addon-wrapper/min-height',
      'shared-components/cell/variants/addon-size/sm/layers/root/gap',
    ]);
    expect(nativeProjection).toHaveLength(2405);
    // October API: a generic Cell.Addon owns only its base gap; children own their size.
    const replacedAddonNames = new Set(
      ['300', '400', '500', '600'].flatMap((size) => [
        `shared-components/cell-addon/size/${size}/icon/size`,
        `shared-components/cell-addon/size/${size}/root/gap`,
        `shared-components/cell-end-addon/size/${size}/loader/size`,
      ]),
    );
    expect(
      nativeProjection.filter((entry) => replacedAddonNames.has(String(entry[1]))),
    ).toHaveLength(12);
    const addonBase = [
      'core',
      'shared-components/cell-addon/size/base/root/gap',
      'FLOAT',
      { value: { alias: 'core::space/200' } },
      [],
    ];
    expect(
      [
        ...nativeProjection.filter(
          (entry) =>
            !excludedNames.has(String(entry[1])) && !replacedAddonNames.has(String(entry[1])),
        ),
        addonBase,
      ].sort(byName),
    ).toEqual(compiledProjection);
    expect(
      nativeProjection
        .filter((entry) => excludedNames.has(String(entry[1])))
        .map((entry) => [entry[0], entry[1], entry[2], entry[3], entry[4]]),
    ).toEqual(
      excludedCellVariables
        .map((entry) => [
          entry.collection,
          entry.name,
          entry.type,
          entry.valuesByMode,
          entry.scopes,
        ])
        .sort(byName),
    );
    expect(excludedCellVariables.every((entry) => entry.id.startsWith('VariableID:'))).toBe(true);

    expect(contract.components.shared?.cell?.dimensions).toEqual({});
    expect(contract.components.shared?.cell?.dimensionOrder).toEqual([]);
    expect(contract.components.shared?.cell?.size).toHaveProperty('lg');
    expect(contract.components.shared?.cell?.size).toHaveProperty('md');
    expect(contract.components.shared?.cell?.layers.addon).toEqual({
      extends: '{components.shared.cell-addon}',
    });
    expect(contract.components.shared?.['cell-addon']?.size).toEqual({
      base: { root: { gap: { type: 'number', value: '{core.space.200}' } } },
    });
    expect(contract.components.shared?.['cell-end-addon']).toBeUndefined();
    expect(
      (preview.plan.variablesPlan ?? []).some((plan) =>
        plan.variableName.startsWith('shared-components/cell/variants/addon-size/'),
      ),
    ).toBe(false);
    expect(preview.plan.collectionsPlan?.map((plan) => [plan.collectionName, plan.modes])).toEqual([
      ['core', ['value']],
      ['platform', ['apple', 'android', 'web']],
      ['size-class', ['sm', 'md', 'lg', 'xl']],
      ['theme', ['light', 'dark']],
    ]);
  });

  it('keeps alpha colors generated from their palette source instead of freezing their RGBA', () => {
    const contract = createDefaultTokenContract();
    contract.core.palette.absinthe['700'] = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'color',
        values: { light: '#123456', dark: '#654321' },
      },
    };
    const preview = compileTokenContractPreview({ contract });
    const proxies = preview.plan.variablesPlan?.filter((plan) => plan.figmaOnly) ?? [];
    expect(preview.diagnostics).toEqual([]);
    expect(proxies).toHaveLength(110);
    expect(proxies.find((plan) => plan.variableName === 'palette/absinthe/700/20')).toMatchObject({
      collectionName: 'theme',
      dependencyPaths: ['core.palette.absinthe.700'],
      valuesByMode: {
        light: { type: 'color', r: 18 / 255, g: 52 / 255, b: 86 / 255, a: 0.2 },
      },
    });
    expect(
      preview.plan.variablesPlan?.some((plan) =>
        Object.values(plan.valuesByMode).some(
          (value) =>
            typeof value === 'object' &&
            value.type === 'alias' &&
            value.ref === 'palette/absinthe/700/20',
        ),
      ),
    ).toBe(true);
    expect(proxies.some((plan) => plan.variableName === 'palette/absinthe/500/20')).toBe(false);
  });
});
