import { describe, expect, it } from 'vitest';
import {
  canonicalizeComponentSelector,
  compileTokenContractPreview,
  createComponentTokenResolver,
  type TokenContractV1,
  type TokenLeaf,
  validateTokenContract,
} from '..';

const color = (value: string): TokenLeaf => ({ type: 'color', value });
const createContract = (): TokenContractV1 => ({
  schemaVersion: 1,
  core: { palette: {} },
  semantic: {},
  modeCollections: { theme: { modes: ['light', 'dark'] } },
  components: {
    stateSchema: {
      groups: {
        selection: { priority: 10, values: { checked: 0, unchecked: 1 } },
        interaction: { priority: 20, values: { hover: 0, pressed: 1 } },
      },
    },
    items: {
      button: {
        dimensions: { intent: ['brand', 'neutral'], variant: ['primary', 'secondary'] },
        dimensionOrder: ['variant', 'intent'],
        layers: { root: { nodeType: 'FRAME' }, content: { nodeType: 'TEXT' } },
        size: { base: { root: { 'padding-inline': { type: 'number', value: 12 } } } },
        theme: {
          default: {
            base: {
              root: { 'border-color': color('#000000') },
              content: { color: color('#111111') },
            },
            variants: {
              'variant=primary': { content: { color: color('#222222') } },
              'intent=brand|variant=primary': { content: { color: color('#333333') } },
            },
          },
        },
        states: {
          'interaction=hover': {
            root: { 'border-color': color('#444444'), 'caret-color': color('#777777') },
          },
          'intent=brand|interaction=hover|variant=primary': {
            content: { color: color('#555555') },
          },
          'interaction=pressed|selection=checked': { content: { color: color('#666666') } },
        },
      },
    },
    shared: {},
  },
});

const button = (contract: TokenContractV1) => {
  const value = contract.components.items.button;
  if (!value) throw new Error('Missing button fixture');
  return value;
};

describe('declared component dimensions and conditional recipes', () => {
  it('resolves base, matching variants and mixed states without manufacturing absent axes', () => {
    const contract = createContract();
    const resolve = createComponentTokenResolver(contract);
    expect(validateTokenContract(contract).valid).toBe(true);
    const active = resolve('button', {
      dimensions: { variant: 'primary', intent: 'brand' },
      states: { interaction: 'hover' },
    });
    expect(active.issues).toEqual([]);
    expect(active.layers).toEqual({
      content: { color: color('#555555') },
      root: {
        'padding-inline': { type: 'number', value: 12 },
        'border-color': color('#444444'),
        'caret-color': color('#777777'),
      },
    });
    expect(
      resolve('button', { dimensions: { variant: 'primary', intent: 'brand' } }).layers.content
        ?.color,
    ).toEqual(color('#333333'));
    expect(
      resolve('button', { dimensions: { variant: 'secondary' } }).layers.content?.color,
    ).toEqual(color('#111111'));
    expect(resolve('button').layers.root?.['border-color']).toEqual(color('#000000'));
  });

  it('projects only declared axis/value and state group/value pairs with stable order', () => {
    const contract = createContract();
    button(contract).theme.default = {
      base: {
        root: {
          'border-color': {
            type: 'modes',
            value: {
              collection: 'theme',
              valueType: 'color',
              values: { light: '#ffffff', dark: '#000000' },
            },
          },
        },
      },
      variants: button(contract).theme.default?.variants,
    };
    const preview = compileTokenContractPreview({ contract });
    const names = preview.plan.variablesPlan?.map((plan) => plan.variableName) ?? [];
    expect(preview.diagnostics).toEqual([]);
    expect(names).toContain('components/button/variants/base/layers/root/border-color');
    expect(names).toContain(
      'components/button/variants/variant/primary/intent/brand/layers/content/color',
    );
    expect(names).toContain(
      'components/button/variants/variant/primary/intent/brand/states/interaction/hover/content/color',
    );
    expect(names).toContain(
      'components/button/variants/base/states/selection/checked/interaction/pressed/content/color',
    );
    expect(names).toContain('components/button/size/base/root/padding-inline');
    expect(
      preview.plan.variablesPlan?.find((plan) =>
        plan.tokenPath.endsWith('.states.interaction=hover.root.caret-color'),
      )?.collectionKey,
    ).toBe('core');
    expect(names.some((name) => name.endsWith('/theme') || name.includes('/default/'))).toBe(false);
    expect(
      canonicalizeComponentSelector(
        'interaction=pressed|intent=brand|selection=checked|variant=primary',
        button(contract),
        contract.components.stateSchema,
      ),
    ).toBe('variant=primary|intent=brand|selection=checked|interaction=pressed');
  });

  it('uses canonical shared recipe names for reference aliases in component variables', () => {
    const contract = createContract();
    contract.components.shared = {
      surface: {
        dimensions: {},
        dimensionOrder: [],
        layers: { root: { nodeType: 'FRAME' } },
        size: {},
        theme: { default: { base: { root: { color: color('#abcdef') } } } },
      },
    };
    button(contract).theme.default = {
      base: { root: { color: color('{components.shared.surface.theme.default.base.root.color}') } },
    };
    const plan = compileTokenContractPreview({ contract }).plan.variablesPlan;
    const consumer = plan?.find(
      (item) => item.tokenPath === 'components.items.button.theme.default.base.root.color',
    );
    expect(consumer?.valuesByMode.value).toMatchObject({
      type: 'alias',
      ref: 'shared-components/surface/variants/base/layers/root/color',
    });
    expect(
      createComponentTokenResolver(contract)('surface', {}, 'shared').layers.root?.color,
    ).toEqual(color('#abcdef'));
  });

  it('does not change legacy compiler naming when dimensions are absent', () => {
    const contract = createContract();
    const component = button(contract);
    delete component.dimensions;
    delete component.dimensionOrder;
    component.states = { 'interaction=hover': { root: { color: color('#000000') } } };
    component.theme = {
      brand: { base: {}, variants: { primary: { root: { color: color('#111111') } } } },
    };
    const names = compileTokenContractPreview({ contract }).plan.variablesPlan?.map(
      (plan) => plan.variableName,
    );
    expect(names).toContain(
      'components/button/variants/primary/default/default/default/default/root/color/theme',
    );
  });

  it('aliases nested component modes through the inner selector collection and canonical name', () => {
    const contract = createContract();
    contract.modeCollections.platform = {
      ...contract.modeCollections.platform,
      modes: ['apple', 'web'],
    };
    contract.modeCollections['size-class'] = { modes: ['sm', 'lg'] };
    contract.components.shared ??= {};
    contract.components.shared.layout = {
      dimensions: {},
      dimensionOrder: [],
      layers: { root: { nodeType: 'FRAME' } },
      size: {
        base: {
          root: {
            width: {
              type: 'modes',
              value: {
                collection: 'platform',
                valueType: 'modes',
                values: {
                  apple: {
                    collection: 'size-class',
                    valueType: 'number',
                    values: { sm: 100, lg: 200 },
                  },
                  web: {
                    collection: 'size-class',
                    valueType: 'number',
                    values: { sm: 300, lg: 400 },
                  },
                },
              },
            },
          },
        },
      },
    };
    button(contract).size = {
      base: {
        root: {
          width: { type: 'number', value: '{components.shared.layout.size.base.root.width}' },
        },
      },
    };
    const preview = compileTokenContractPreview({ contract });
    expect(preview.diagnostics).toEqual([]);
    const plans = new Map(preview.plan.variablesPlan?.map((plan) => [plan.variableName, plan]));
    expect(plans.get('shared-components/layout/size/base/root/width')).toMatchObject({
      collectionKey: 'size-class',
      valuesByMode: {
        sm: {
          type: 'alias',
          collectionName: 'platform',
          ref: 'shared-components/layout/size/base/root/width/sm',
        },
        lg: {
          type: 'alias',
          collectionName: 'platform',
          ref: 'shared-components/layout/size/base/root/width/lg',
        },
      },
    });
    expect(plans.get('shared-components/layout/size/base/root/width/sm')).toMatchObject({
      collectionKey: 'platform',
      valuesByMode: { apple: 100, web: 300 },
    });
    expect(plans.get('components/button/size/base/root/width')).toMatchObject({
      collectionKey: 'size-class',
      valuesByMode: {
        sm: {
          type: 'alias',
          collectionName: 'size-class',
          ref: 'shared-components/layout/size/base/root/width',
        },
        lg: {
          type: 'alias',
          collectionName: 'size-class',
          ref: 'shared-components/layout/size/base/root/width',
        },
      },
    });
    expect(
      createComponentTokenResolver(contract)('layout', {}, 'shared').layers.root?.width,
    ).toMatchObject({ type: 'modes', value: { collection: 'platform', valueType: 'modes' } });
  });

  it('diagnoses equal-specificity overlapping assignments and resolves disjoint selector values', () => {
    const contract = createContract();
    const recipe = button(contract).theme.default;
    if (!recipe) throw new Error('Missing default recipe');
    recipe.variants = {
      'variant=primary': { root: { color: color('#000000') } },
      'intent=brand': { root: { color: color('#ffffff') } },
    };
    expect(validateTokenContract(contract).issues).toContainEqual(
      expect.objectContaining({ message: expect.stringContaining('Ambiguous equally specific') }),
    );
    expect(
      createComponentTokenResolver(contract)('button', {
        dimensions: { variant: 'primary', intent: 'brand' },
      }).layers,
    ).toEqual({});
    recipe.variants = {
      'variant=primary': { root: { color: color('#000000') } },
      'variant=secondary': { root: { color: color('#ffffff') } },
    };
    expect(validateTokenContract(contract).valid).toBe(true);
  });

  it('rejects undeclared axes, duplicate selector groups, colliding state groups and missing order', () => {
    const contract = createContract();
    const component = button(contract);
    component.dimensionOrder = ['variant'];
    component.dimensions = { ...component.dimensions, interaction: ['hover'] };
    component.states = {
      'variant=primary|variant=secondary|interaction=hover': { root: { color: color('#ffffff') } },
    };
    component.theme.default = {
      base: {},
      variants: { 'tone=brand': { root: { color: color('#ffffff') } } },
    };
    const issues = validateTokenContract(contract).issues;
    expect(issues.map((issue) => issue.message)).toEqual(
      expect.arrayContaining([
        expect.stringContaining('dimensionOrder'),
        expect.stringContaining('cannot overlap state groups'),
        expect.stringContaining('unique group=value'),
        expect.stringContaining('Unknown dimension'),
      ]),
    );
    expect(
      canonicalizeComponentSelector('variant=primary|variant=secondary', component),
    ).toBeNull();
    expect(canonicalizeComponentSelector('intent=brand', component)).toBeNull();
    const valid = createComponentTokenResolver(createContract());
    expect(valid('button', { dimensions: { tone: 'brand' } }).issues).toHaveLength(1);
    expect(valid('button', { states: { interaction: 'unknown' } }).issues).toHaveLength(1);
  });

  it('leaves target-specific scopes and Boolean writable scopes out of the generic plan', () => {
    const contract = createContract();
    contract.semantic.effect = { shadow: { '100': color('#000000') } };
    contract.semantic['collection-name'] = { platform: { type: 'string', value: 'web' } };
    contract.semantic.conditions = { enabled: { type: 'boolean', value: true } };
    const plans = new Map(
      compileTokenContractPreview({ contract }).plan.variablesPlan?.map((plan) => [
        plan.tokenPath,
        plan,
      ]),
    );
    expect(plans.get('semantic.effect.shadow.100')?.scopes).toEqual([]);
    expect(plans.get('semantic.collection-name.platform')?.scopes).toEqual([]);
    expect(plans.get('semantic.conditions.enabled')?.scopes).toEqual([]);
  });
});
