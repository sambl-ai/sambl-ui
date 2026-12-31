import { createDefaultTokenContract, getTokenAtPath } from '@sambl/token-contract';
import { describe, expect, it } from 'vitest';
import { createStarterUiConfig } from '../internal/starter-structure';

const compact = (size: string, emphasis = 'default') =>
  `semantic.typography.compact.${size}.${emphasis}`;
const sizes = (entries: Record<string, string>, emphasis: string) =>
  Object.fromEntries(
    Object.entries(entries).map(([size, scale]) => [size, compact(scale, emphasis)]),
  );

describe('component typography from the accepted October 20 handoff', () => {
  const contract = createDefaultTokenContract();
  const components = createStarterUiConfig(contract).components ?? {};

  it('maps every sized text-owning control to its complete component recipe', () => {
    const actionSizes = {
      '100': '100',
      '150': '150',
      '200': '150',
      '300': '200',
      '400': '250',
      '500': '300',
      '600': '350',
      '700': '350',
    };
    const inputSizes = { '400': '250', '500': '300', '600': '350' };
    expect(components.button?.typography?.content).toBeUndefined();
    expect(components.button?.base?.content).not.toHaveProperty('fontFeatureSettings');
    expect(components.button?.base?.label).toHaveProperty('fontFeatureSettings');
    expect(components.chip?.base?.content).toHaveProperty('fontFeatureSettings');
    expect(createStarterUiConfig().components?.button?.base?.content).not.toHaveProperty(
      'fontFeatureSettings',
    );
    expect(components.button?.typography?.label).toEqual(sizes(actionSizes, 'accent'));
    expect(components['flex-button']?.typography?.content).toEqual(
      sizes({ '300': '200', ...inputSizes }, 'accent'),
    );
    expect(components.chip?.typography?.content).toEqual(
      sizes({ '200': '200', '300': '200', ...inputSizes, '700': '350' }, 'default'),
    );
    expect(components.segment?.typography?.content).toEqual(
      sizes({ '400': '200', '500': '250', '600': '300', '700': '350' }, 'accent'),
    );
    expect(components.tab?.typography?.content).toEqual(
      sizes({ '300': '200', ...inputSizes, '700': '350' }, 'accent'),
    );
    expect(components.input?.typography?.value).toEqual(sizes(inputSizes, 'default'));
    expect(components.textarea?.typography?.value).toEqual(sizes(inputSizes, 'default'));
    expect(components.textarea?.typography?.addon).toEqual(sizes(inputSizes, 'default'));
    expect(components.input?.typography?.addon).toEqual(sizes(inputSizes, 'default'));
    expect(components['inline-input']?.typography?.root).toEqual({
      ...sizes(inputSizes, 'default'),
      '700': compact('400'),
      '800': 'semantic.typography.display.450.default',
      '900': 'semantic.typography.display.500.default',
    });
    expect(components.badge?.typography?.label).toEqual(
      sizes({ '400': '150', '500': '200', '600': '200' }, 'default'),
    );
    expect(components.pimple?.typography?.label).toEqual(
      sizes({ '300': '100', '400': '150', '500': '200', '600': '250', '700': '300' }, 'accent'),
    );
    expect(components['list-item']?.typography).toEqual({
      title: sizes(inputSizes, 'accent'),
      value: sizes(inputSizes, 'default'),
    });
  });

  it('lets both addons share an independently editable gap and supports legacy contracts', () => {
    const custom = createDefaultTokenContract();
    const size = custom.components.items.input.size['600'];
    const readGap = () =>
      createStarterUiConfig(custom).components?.input?.variants?.size?.['600']?.addon?.gap;
    const original = readGap();
    const gap = getTokenAtPath(custom, 'components.items.input.size.600.addon.gap');
    if (gap?.type !== 'number') throw new Error('Missing input addon gap');
    gap.value = '{core.space.100}';
    expect(readGap()).not.toBe(original);
    Reflect.deleteProperty(size, 'addon');
    expect(readGap()).toBe(original);
    const shared = custom.components.shared?.input?.size['600'];
    if (shared) Reflect.deleteProperty(shared, 'addon');
    expect(readGap()).toBe(original);
  });

  it('places textarea addons in the same recipe shell as the native editor', () => {
    const textarea = components.textarea;
    expect(textarea?.slots?.placeholder).toBe('value');
    expect(textarea?.base?.root?.display).toBe('flex');
    expect(textarea?.base?.root?.alignItems).toBe('center');
    expect(textarea?.base?.root?.['&:has([data-sambl-addon])']).toEqual({
      alignItems: 'flex-start',
    });
    expect(textarea?.base?.value?.flex).toBe(1);
    expect(textarea?.base?.addon?.display).toBe('inline-flex');
    expect(textarea?.base?.addon?.alignSelf).toBe('flex-start');
    expect(textarea?.variants?.size?.['600']?.addon?.gap).toBeDefined();
    for (const size of ['400', '500', '600']) {
      expect(textarea?.variants?.size?.[size]?.addon?.marginBlock).toBeUndefined();
      expect(components.input?.variants?.size?.[size]?.addon?.marginBlock).toBeUndefined();
    }
  });

  it('uses local textarea value colors for addons before falling back to shared input colors', () => {
    const custom = createDefaultTokenContract();
    const readColor = () => createStarterUiConfig(custom).components?.textarea?.base?.addon?.color;
    const original = readColor();
    const color = getTokenAtPath(
      custom,
      'components.items.textarea.states.validation=valid.value.color',
    );
    if (color?.type !== 'color') throw new Error('Missing textarea value color');
    color.value = '{semantic.colors.content.neutral-tertiary}';
    expect(readColor()).not.toBe(original);
    Reflect.deleteProperty(custom.components.items.textarea.states ?? {}, 'validation=valid');
    expect(readColor()).toBe(original);
  });

  it('keeps fixed text styles and leaves composed Slot content independent', () => {
    expect(components['shared-field-shell']?.typography).toEqual({
      label: compact('250'),
      helper: compact('250'),
      error: compact('250'),
    });
    expect(components['field-wrapper']).toBeUndefined();
    expect(components['character-count']?.typography?.root).toBe(compact('250'));
    expect(components.breadcrumb?.typography?.content).toBe(compact('300', 'accent'));
    expect(components.toast?.typography?.label).toBe(compact('300', 'accent'));
    expect(components.snackbar?.typography).toEqual({
      title: compact('350', 'accent'),
      description: compact('250'),
    });
    expect(components['tooltip-content']?.typography?.content).toBe(compact('200'));
    expect(components['tab-bar-item']?.typography?.content).toBe(compact('200', 'accent'));
    expect(components.link?.typography?.root).toBe(
      'semantic.typography.semantic.paragraph-m.default',
    );
    expect(components.dropdown?.typography?.['group-label']).toBe(compact('200', 'accent'));
    for (const name of [
      'accordion',
      'accordion-button',
      'board',
      'breadcrumbs',
      'chips',
      'image',
      'shared-cell',
      'shared-cell-addon',
      'shared-list',
      'main-layout',
      'notification-provider',
      'loader',
      'checkbox',
      'radio',
      'switch',
      'rich-icon',
      'segmented-control',
      'select-item',
      'select-custom-item',
      'separator',
      'shape',
      'skeleton',
      'slider',
      'progress-bar',
      'tab-bar',
      'tab-bar-group',
      'tappable',
      'tooltip',
    ])
      expect(components[name]?.typography).toBeUndefined();
  });

  it('selects all sixteen responsive Semantic Text styles on the root', () => {
    const semantic = components['semantic-text'];
    expect(semantic?.typographyAxis).toBe('variant');
    expect(semantic?.defaultVariants?.variant).toBe('header-xl');
    const mapping = semantic?.typography?.root;
    expect(typeof mapping).toBe('object');
    expect(Object.keys(mapping ?? {})).toHaveLength(16);
    for (const [variant, style] of Object.entries(typeof mapping === 'object' ? mapping : {})) {
      const emphasis = /^(compact|paragraph)-/.test(variant) ? 'default' : 'accent';
      expect(style).toBe(`semantic.typography.semantic.${variant}.${emphasis}`);
      for (const field of [
        'font-family',
        'font-size',
        'font-weight',
        'line-height',
        'letter-spacing',
      ]) {
        expect(getTokenAtPath(contract, `${style}.${field}`)).toMatchObject({
          type: 'modes',
          value: { collection: 'size-class' },
        });
      }
    }
    expect(Object.keys(semantic?.typography ?? {})).toEqual(['root']);
  });

  it('resolves all selected typography presets through all five fields', () => {
    for (const component of Object.values(components)) {
      for (const mapping of Object.values(component.typography ?? {})) {
        const presets = typeof mapping === 'string' ? [mapping] : Object.values(mapping);
        for (const preset of presets) {
          for (const field of [
            'font-family',
            'font-size',
            'font-weight',
            'line-height',
            'letter-spacing',
          ]) {
            expect(
              getTokenAtPath(contract, `${preset}.${field}`),
              `${preset}.${field}`,
            ).toBeDefined();
          }
        }
      }
    }
  });

  it('assigns navigation titles only to default and prominent centers', () => {
    const center = components['nav-bar']?.base?.center;
    const ordinary = center?.['&[data-variant="default"]'];
    const prominent = center?.['&[data-variant="prominent"]'];
    expect(ordinary).toMatchObject({
      fontSize: 'var(--font-sizes-semantic-typography-semantic-header-xs-accent-font-size)',
    });
    expect(prominent).toMatchObject({
      fontSize: 'var(--font-sizes-semantic-typography-semantic-header-m-accent-font-size)',
      textAlign: 'start',
      justifyContent: 'flex-start',
    });
    expect(center?.fontSize).toBeUndefined();
    expect(center?.['&[data-variant="custom"]']).toBeUndefined();
    expect(center?.['&[data-variant="empty"]']).toBeUndefined();
    for (const name of ['modal', 'popup', 'fullscreen']) {
      expect(components[name]?.typography?.title).toBe(
        'semantic.typography.semantic.header-m.accent',
      );
    }
  });
});
