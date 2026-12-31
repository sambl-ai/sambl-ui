import { describe, expect, it } from 'vitest';
import { createDefaultTokenContract } from '../../defaults';
import {
  createUiCodeReferenceSnapshot,
  getUiCodeComponent,
  listUiCodeComponents,
  runUiCode,
  type UiCodeApiManifest,
} from '../../ui-code';

const api: UiCodeApiManifest = {
  schemaVersion: 1,
  package: { name: '@sambl/ui', version: '0.1.0' },
  components: {
    cell: { exportName: 'Cell', parts: ['Root', 'Addon'] },
    'segmented-control': { exportName: 'SegmentedControl', parts: ['Root', 'Item'] },
    accordion: {
      exportName: 'Accordion',
      parts: ['Root', 'Item', 'ItemTrigger', 'ItemIndicator', 'ItemContent'],
    },
    button: { exportName: 'Button', parts: ['Root', 'Label', 'Icon'], rootElement: 'button' },
    input: {
      exportName: 'Input',
      parts: ['Root', 'AddonStart', 'AddonEnd', 'ClearTrigger'],
      rootElement: 'div',
      props: { showMask: { type: 'boolean', values: ['true', 'false'] } },
    },
    'inline-input': {
      exportName: 'InlineInput',
      parts: ['Root', 'AddonStart', 'AddonEnd', 'ClearTrigger'],
      rootElement: 'div',
      props: { showMask: { type: 'boolean', values: ['true', 'false'] } },
    },
    textarea: {
      exportName: 'Textarea',
      parts: ['Root', 'AddonStart', 'AddonEnd', 'ClearTrigger'],
      rootElement: 'div',
      props: {
        showMask: { type: 'boolean', values: ['true', 'false'] },
        rows: { type: 'number', values: [] },
        maxRows: { type: 'number', values: [] },
      },
    },
    loader: {
      exportName: 'Loader',
      parts: ['Root', 'Track', 'Indicator'],
      rootElement: 'span',
    },
    board: { exportName: 'Board', parts: ['Root', 'Items'], rootElement: 'div' },
    chips: {
      exportName: 'Chips',
      parts: ['Root', 'Items', 'Item'],
      props: { layout: { values: ['wrap', 'single-row'] } },
    },
    'nav-bar': {
      exportName: 'NavBar',
      parts: ['Root', 'Start', 'Center', 'End'],
      partProps: { Center: { variant: { values: ['default', 'prominent', 'custom', 'empty'] } } },
    },
    tappable: { exportName: 'Tappable', parts: [], rootElement: 'button' },
    dropdown: {
      exportName: 'Dropdown',
      parts: ['Root', 'Trigger', 'Portal', 'Positioner', 'Content', 'Items', 'Item', 'ItemText'],
    },
    select: {
      exportName: 'Select',
      parts: [
        'Root',
        'Trigger',
        'Portal',
        'Content',
        'Item',
        'ItemText',
        'HiddenSelect',
        'ItemGroup',
        'ItemGroupLabel',
        'CustomItem',
        'CustomItemText',
        'CustomItemIndicator',
      ],
      partProps: { Item: { loading: { type: 'boolean', values: ['true', 'false'] } } },
    },
    image: {
      exportName: 'Image',
      parts: ['Root', 'Img', 'Fallback'],
      rootElement: 'span',
      props: { aspectRatio: { values: ['1:1', '16:9'] } },
    },
    shape: {
      exportName: 'Shape',
      parts: ['Root', 'Vector'],
      rootElement: 'span',
      props: { shape: { values: ['squircle', 'circle', 'rectangle'] } },
      partProps: { Vector: { shape: { values: ['squircle', 'circle', 'rectangle'] } } },
    },
    'rich-icon': {
      exportName: 'RichIcon',
      parts: ['Root', 'Graphic', 'MaskedContent'],
      rootElement: 'span',
      props: { shape: { values: ['squircle', 'circle', 'rectangle'] } },
    },
    markdown: {
      exportName: 'Markdown',
      parts: ['Root', 'Paragraph', 'Heading1', 'Heading2', 'Image'],
    },

    field: {
      exportName: 'Field',
      parts: [
        'Root',
        'LabelRow',
        'Label',
        'Control',
        'ClearTrigger',
        'LabelEnd',
        'Supporting',
        'SupportingStart',
        'SupportingEnd',
      ],
    },
    list: { exportName: 'List', parts: ['Root', 'Item', 'Item.Title'] },
    breadcrumbs: {
      exportName: 'Breadcrumbs',
      parts: ['Root', 'List', 'Item', 'Link', 'Current', 'Separator'],
    },
    'character-count': { exportName: 'CharacterCount', parts: [], rootElement: 'output' },
    icon: { exportName: 'Icon', parts: [] },
    typography: { exportName: 'Typography', parts: [] },
    'notification-provider': { exportName: 'NotificationProvider', parts: [] },
  },
};

describe('UI code reference', () => {
  const contract = createDefaultTokenContract();
  const snapshot = createUiCodeReferenceSnapshot(contract, api);

  it('derives dimensions, states and composition relations from the contract', () => {
    const button = snapshot.components.find((item) => item.name === 'button');
    expect(button?.dimensionValues).toMatchObject({
      variant: ['secondary', 'tertiary', 'primary'],
      intent: ['neutral', 'positive', 'negative', 'brand'],
    });
    expect(button?.sizes).toContain('400');
    expect(button?.stateGroups.interaction).toContain('hover');
    const segmented = snapshot.components.find((item) => item.name === 'segmented-control');
    expect(segmented?.composes).toContainEqual({
      layer: 'item',
      component: 'segment',
      section: 'items',
    });
    const segment = snapshot.components.find((item) => item.name === 'segment');
    expect(segment?.usedBy).toContainEqual({
      component: 'segmented-control',
      layer: 'item',
      section: 'items',
    });
  });

  it('handles a full web export and a portable snapshot through one pure entry', () => {
    const request = { schemaVersion: 1, action: 'context', component: 'input' } as const;
    const fromWeb = runUiCode(request, { contract });
    const fromSnapshot = runUiCode(request, snapshot);
    expect(fromWeb.ok).toBe(true);
    expect(fromSnapshot.data).toEqual({
      ...(fromWeb.data as object),
      publicParts: ['Root', 'AddonStart', 'AddonEnd', 'ClearTrigger'],
      optionalParts: ['AddonStart', 'AddonEnd', 'ClearTrigger'],
      relatedParts: ['AddonStart', 'AddonEnd', 'ClearTrigger'],
      publicProps: { showMask: { type: 'boolean', values: ['true', 'false'] } },
    });
    expect(fromWeb.data).toMatchObject({ relatedParts: [] });
    expect(snapshot).toEqual(createUiCodeReferenceSnapshot(contract, api));
    expect(
      runUiCode({ schemaVersion: 1, action: 'code', component: 'button' }, { contract }),
    ).toMatchObject({ ok: false, diagnostics: [{ code: 'NEEDS_INPUT' }] });
  });

  it('keeps Input addons in the raw contract but omits standalone reference entries', () => {
    const input = contract.components.items.input;
    if (!input) throw new Error('Starter Input contract is missing.');
    const withAddonTokens = {
      ...contract,
      components: {
        ...contract.components,
        items: {
          ...contract.components.items,
          'input-addon-start': input,
          'input-addon-end': input,
        },
      },
    };
    const exported = createUiCodeReferenceSnapshot(withAddonTokens, api);
    expect(Object.keys(withAddonTokens.components.items)).toContain('input-addon-start');
    expect(exported.components.some((component) => component.name === 'input-addon-start')).toBe(
      false,
    );
    expect(exported.components.some((component) => component.name === 'input-addon-end')).toBe(
      false,
    );
    expect(exported.publicApi?.components.input?.parts).toContain('AddonStart');
    expect(exported.publicApi?.components.input?.parts).toContain('AddonEnd');
    expect(
      listUiCodeComponents(withAddonTokens).some(
        (component) => component.name === 'input-addon-start',
      ),
    ).toBe(false);
    expect(getUiCodeComponent(withAddonTokens, 'input-addon-end')).toBeNull();
  });

  it('exposes and generates source-derived public props separately from token dimensions', () => {
    const shapeContext = runUiCode(
      { schemaVersion: 1, action: 'context', component: 'shape' },
      snapshot,
    );
    expect(shapeContext.data).toMatchObject({
      publicProps: { shape: { values: ['squircle', 'circle', 'rectangle'] } },
    });
    const shape = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'shape',
        selection: { props: { shape: 'circle' } },
      },
      snapshot,
    );
    expect(shape.data).toMatchObject({
      code: expect.stringContaining('<Shape.Root shape="circle"'),
    });
    expect(JSON.stringify(shape.data)).not.toContain('shape="squircle"');
    const image = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'image',
        selection: {
          props: { aspectRatio: '16:9' },
          inputs: { src: '/example.png', alt: 'Example' },
        },
      },
      snapshot,
    );
    expect(image.data).toMatchObject({
      code: expect.stringContaining('<Image.Root aspectRatio="16:9">'),
    });
    const richIcon = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'rich-icon',
        selection: { props: { shape: 'rectangle' } },
      },
      snapshot,
    );
    expect(richIcon.data).toMatchObject({
      code: expect.stringContaining('<RichIcon.Root shape="rectangle" '),
    });
    const invalidProps: Record<string, string>[] = [{ shape: 'diamond' }, { color: 'brand' }];
    for (const props of invalidProps) {
      expect(
        runUiCode(
          { schemaVersion: 1, action: 'code', component: 'shape', selection: { props } },
          snapshot,
        ),
      ).toMatchObject({ ok: false, diagnostics: [{ code: 'INVALID_SELECTION' }] });
    }
  });

  it('emits a simple Button and composite Input using source-derived public parts', () => {
    const button = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'button',
        selection: { size: '400', dimensions: { variant: 'primary', intent: 'brand' } },
      },
      snapshot,
    );
    expect(button.ok).toBe(true);
    expect(button.data).toMatchObject({
      code: expect.stringContaining('<Button.Label>Save changes</Button.Label>'),
    });
    expect(button.data).toMatchObject({
      code: expect.stringContaining('<Button.Root size="400" variant="primary" intent="brand">'),
      diagnostics: [],
    });
    const input = runUiCode(
      { schemaVersion: 1, action: 'code', component: 'input', selection: { size: '500' } },
      snapshot,
    );
    expect(input.ok).toBe(true);
    expect(input.data).toMatchObject({
      code: expect.stringContaining(
        '<Input.Root size="500" aria-label="Amount" placeholder="0.00">',
      ),
      diagnostics: [],
    });
    expect(JSON.stringify(input.data)).not.toContain('AddonStart');
    const inputWithAddons = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'input',
        selection: { size: '500', parts: ['AddonStart', 'AddonEnd'] },
      },
      snapshot,
    );
    expect(inputWithAddons.ok).toBe(true);
    expect(inputWithAddons.data).toMatchObject({
      code: expect.stringContaining('<Input.AddonStart>$</Input.AddonStart>'),
    });
    expect(inputWithAddons.data).toMatchObject({
      code: expect.stringContaining('<Input.AddonEnd>USD</Input.AddonEnd>'),
    });
    const inputCode = (inputWithAddons.data as { code: string }).code;
    expect(inputCode.indexOf('<Input.Root')).toBeLessThan(inputCode.indexOf('<Input.AddonStart>'));
    expect(inputCode.indexOf('<Input.AddonStart>')).toBeLessThan(
      inputCode.indexOf('<Input.AddonEnd>'),
    );
    expect(inputCode).not.toContain('<Input.Control');
  });

  it('keeps editor controls private and applies mask visibility on Root', () => {
    for (const family of ['input', 'inline-input', 'textarea']) {
      const context = runUiCode(
        { schemaVersion: 1, action: 'context', component: family },
        snapshot,
      );
      expect(context.data).toMatchObject({
        relatedParts: ['AddonStart', 'AddonEnd', 'ClearTrigger'],
        publicParts: ['Root', 'AddonStart', 'AddonEnd', 'ClearTrigger'],
        optionalParts: ['AddonStart', 'AddonEnd', 'ClearTrigger'],
        publicProps: { showMask: { type: 'boolean', values: ['true', 'false'] } },
      });
      expect((context.data as { partProps?: object }).partProps).toBeUndefined();
    }
    for (const part of [
      'Control',
      'Content',
      'Value',
      'Icon',
      'Placeholder',
      'Cursor',
      'Mask',
      'Prefix',
      'Postfix',
    ]) {
      expect(
        runUiCode(
          { schemaVersion: 1, action: 'code', component: 'input', selection: { parts: [part] } },
          snapshot,
        ),
      ).toMatchObject({ ok: false, diagnostics: [{ code: 'INVALID_SELECTION' }] });
    }
    const masked = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'input',
        selection: {
          inputs: { example: 'masked' },
          props: { showMask: 'true' },
          parts: ['ClearTrigger'],
        },
      },
      snapshot,
    );
    expect(masked).toMatchObject({
      ok: true,
      data: {
        code: expect.stringContaining(
          '<Input.Root showMask aria-label="Access code" mask="AA-9999"',
        ),
      },
    });
    expect((masked.data as { code: string }).code).toContain('placeholder="AA-9999"');
    expect((masked.data as { code: string }).code).toContain('>Clear</Input.ClearTrigger>');
    const textarea = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'textarea',
        selection: {
          inputs: { example: 'masked' },
          props: { showMask: 'true', rows: '2', maxRows: '5' },
          parts: ['AddonEnd'],
        },
      },
      snapshot,
    );
    expect(textarea.ok).toBe(true);
    expect((textarea.data as { code: string }).code).toContain(
      '<Textarea.Root showMask rows={2} maxRows={5} aria-label="Access code" mask="AA-9999"',
    );
    expect((textarea.data as { code: string }).code).toContain('placeholder="AA-9999"');
    expect((textarea.data as { code: string }).code).not.toContain('<Textarea.Control');
    expect((textarea.data as { code: string }).code).not.toContain('CharacterCount');
  });

  it('merges public library components absent from the token contract without inventing axes', () => {
    const board = snapshot.components.find((item) => item.name === 'board');
    expect(board).toMatchObject({ section: 'library', dimensions: [], sizes: [] });
    const boardCode = runUiCode({ schemaVersion: 1, action: 'code', component: 'board' }, snapshot);
    expect(boardCode).toMatchObject({
      ok: true,
      data: { code: expect.stringContaining('<Board.Root>') },
    });
    expect(JSON.stringify(boardCode.data)).not.toContain('TabBarItem');
    const tappable = runUiCode(
      { schemaVersion: 1, action: 'context', component: 'tappable' },
      snapshot,
    );
    expect(tappable.ok).toBe(true);
    expect(tappable.data).toMatchObject({ name: 'tappable', section: 'items' });
  });

  it('uses the same Board primitive when a project adds a recipe', () => {
    const contract = createDefaultTokenContract();
    contract.components.items.board = {
      layers: {},
      size: {},
      dimensions: {},
      dimensionOrder: [],
      theme: { default: { base: {} } },
    };
    const model = createUiCodeReferenceSnapshot(contract, api);
    const result = runUiCode(
      { schemaVersion: 1, action: 'code', component: 'board', section: 'items' },
      model,
    );
    expect(result).toMatchObject({
      ok: true,
      data: { code: expect.stringContaining('<Board.Root>') },
    });
  });

  it('generates a complete Accordion item and reports data-dependent compounds', () => {
    const accordion = runUiCode(
      { schemaVersion: 1, action: 'code', component: 'accordion' },
      snapshot,
    );
    expect(accordion.ok).toBe(true);
    expect(accordion.data).toMatchObject({
      code: expect.stringContaining('<Accordion.Item value="styles">'),
    });
    expect(accordion.data).toMatchObject({
      code: expect.stringContaining('<Accordion.Root defaultValue={[]} collapsible>'),
    });
    expect(accordion.data).toMatchObject({
      code: expect.stringContaining('<Accordion.ItemTrigger type="button"'),
    });
    expect(accordion.data).toMatchObject({
      code: expect.stringContaining('<Accordion.ItemContent padding="0 12px 16px">'),
    });
    expect(
      runUiCode({ schemaVersion: 1, action: 'code', component: 'select' }, snapshot),
    ).toMatchObject({ ok: true });
  });

  it('uses the contract tag dimension for Markdown content', () => {
    const heading = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'markdown',
        selection: { dimensions: { tag: 'h1' } },
      },
      snapshot,
    );
    expect(heading).toMatchObject({
      ok: true,
      data: { code: expect.stringContaining('<Markdown.Heading1>') },
    });
    const h2Only = {
      ...snapshot,
      components: snapshot.components.map((item) =>
        item.name === 'markdown'
          ? { ...item, dimensionValues: { tag: ['h2'] }, dimensions: ['tag'] }
          : item,
      ),
    };
    expect(
      runUiCode({ schemaVersion: 1, action: 'code', component: 'markdown' }, h2Only),
    ).toMatchObject({ ok: true, data: { code: expect.stringContaining('<Markdown.Heading2>') } });
    expect(
      runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component: 'markdown',
          selection: { inputs: { tag: 'h1' } },
        },
        h2Only,
      ),
    ).toMatchObject({ ok: false, diagnostics: [{ code: 'INVALID_SELECTION' }] });
    expect(
      runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component: 'markdown',
          selection: { dimensions: { tag: 'h2' }, inputs: { tag: 'h1' } },
        },
        snapshot,
      ),
    ).toMatchObject({ ok: false, diagnostics: [{ code: 'INVALID_SELECTION' }] });
    const image = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'markdown',
        selection: {
          dimensions: { tag: 'image' },
          inputs: { src: '/a"b.png', alt: 'A "quoted" image' },
        },
      },
      snapshot,
    );
    expect(image).toMatchObject({
      ok: true,
      data: { code: expect.stringContaining('src={"/a\\"b.png"} alt={"A \\"quoted\\" image"}') },
    });
    const invalidImageInputs: Record<string, string>[] = [
      { alt: 'Missing source' },
      { src: 'javascript:alert(1)', alt: 'Bad' },
    ];
    for (const inputs of invalidImageInputs) {
      expect(
        runUiCode(
          {
            schemaVersion: 1,
            action: 'code',
            component: 'markdown',
            selection: { dimensions: { tag: 'image' }, inputs },
          },
          snapshot,
        ),
      ).toMatchObject({ ok: false, diagnostics: [{ code: 'NEEDS_INPUT' }] });
    }
    expect(
      runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component: 'markdown',
          selection: { inputs: { src: '/image.png', alt: 'Image' } },
        },
        snapshot,
      ),
    ).toMatchObject({ ok: false, diagnostics: [{ code: 'INVALID_SELECTION' }] });
  });

  it('rejects contract axes or sizes that special public templates cannot apply', () => {
    const specialNames = [
      'markdown',
      'character-count',
      'icon',
      'typography',
      'notification-provider',
    ];
    const withUnsupportedAxes = {
      ...snapshot,
      components: snapshot.components.map((item) =>
        specialNames.includes(item.name)
          ? {
              ...item,
              dimensions: [...item.dimensions, 'intent'],
              dimensionValues: { ...item.dimensionValues, intent: ['brand'] },
              sizes: ['400'],
            }
          : item,
      ),
    };
    for (const name of specialNames) {
      expect(
        runUiCode(
          { schemaVersion: 1, action: 'code', component: name, selection: { size: '400' } },
          withUnsupportedAxes,
        ),
      ).toMatchObject({ ok: false, diagnostics: [{ code: 'INVALID_SELECTION' }] });
      expect(
        runUiCode(
          {
            schemaVersion: 1,
            action: 'code',
            component: name,
            selection: { dimensions: { intent: 'brand' } },
          },
          withUnsupportedAxes,
        ),
      ).toMatchObject({ ok: false, diagnostics: [{ code: 'INVALID_SELECTION' }] });
    }
  });

  it('keeps list semantics and rejects uncomposed field addon parts', () => {
    const breadcrumb = runUiCode(
      { schemaVersion: 1, action: 'code', component: 'breadcrumbs' },
      snapshot,
    );
    expect(breadcrumb.data).toMatchObject({ code: expect.stringContaining('<Breadcrumbs.List>') });
    const listItem = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'list',
        selection: { size: '600', partProps: { Item: { size: '400' } } },
      },
      snapshot,
    );
    expect(listItem.data).toMatchObject({
      code: expect.stringContaining('<List.Root size="600">'),
    });
    expect(listItem.data).toMatchObject({
      code: expect.stringContaining('<List.Item size="400">'),
    });
    expect(
      runUiCode({ schemaVersion: 1, action: 'code', component: 'list-item' }, snapshot).ok,
    ).toBe(false);
    expect(
      runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component: 'list',
          selection: { partProps: { Item: { size: '900' } } },
        },
        snapshot,
      ).ok,
    ).toBe(false);
    const textarea = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'field',
        selection: { inputs: { example: 'textarea' } },
      },
      snapshot,
    );
    expect(textarea.data).toMatchObject({
      code: expect.stringContaining('<Textarea.Root'),
    });
    expect(JSON.stringify(textarea.data)).not.toContain('<input');
    expect(
      runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component: 'search-field',
          selection: { parts: ['AddonStart'] },
        },
        snapshot,
      ),
    ).toMatchObject({ ok: false, diagnostics: [{ code: 'COMPONENT_NOT_FOUND' }] });
  });

  it('composes readable controlled menus without implicit row wrappers', () => {
    for (const component of ['select', 'dropdown']) {
      const result = runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component,
          selection: { inputs: { example: component === 'select' ? 'controlled' : 'custom' } },
        },
        snapshot,
      );
      expect(result.data).toMatchObject({
        code: expect.stringContaining('  const [open, setOpen] = useState(false);\n'),
      });
      expect(result.data).toMatchObject({
        code: expect.stringContaining(
          component === 'select'
            ? '  return (\n    <>\n      <Select.Root'
            : '  return (\n    <>\n      <Dropdown.Root',
        ),
      });
      expect(JSON.stringify(result.data)).not.toMatch(/cell=|ItemBody|ItemStart|ItemEnd/);
    }
  });
  it('composes select item families using verified owner parts', () => {
    for (const parts of [[], ['CustomItem']]) {
      const result = runUiCode(
        { schemaVersion: 1, action: 'code', component: 'select', selection: { parts } },
        snapshot,
      );
      expect(result.data).toMatchObject({
        code: expect.stringContaining(parts.length ? '<Select.CustomItem ' : '<Select.Item '),
      });
      expect(result.ok).toBe(true);
      expect(result.data).toMatchObject({ code: expect.stringContaining('<Select.Portal>') });
      expect(result.data).toMatchObject({
        code: expect.stringContaining('<Select.Trigger asChild>'),
      });
      expect(result.data).toMatchObject({
        code: expect.stringContaining('<Select.Label>Choose a team</Select.Label>'),
      });
      expect(JSON.stringify(result.data)).not.toContain('<SelectItem.Label>');
      expect(JSON.stringify(result.data)).not.toContain('<SelectCustomItem.Label>');
    }
  });

  it('keeps explicit Select layout commands compatible and rejects duplicate loading bindings', () => {
    for (const [part, example] of [
      ['CustomItem', 'custom'],
      ['ItemGroup', 'grouped'],
    ]) {
      const request = { schemaVersion: 1, action: 'code', component: 'select' } as const;
      const legacy = runUiCode({ ...request, selection: { parts: [part] } }, snapshot);
      const named = runUiCode({ ...request, selection: { inputs: { example } } }, snapshot);
      expect(named.ok).toBe(true);
      expect(named.data).toMatchObject({ code: expect.stringContaining(`<Select.${part} `) });
      expect(legacy.data).toMatchObject({ code: (named.data as { code: string }).code });
    }
    for (const selection of [
      { parts: ['ClearTrigger'] },
      { inputs: { example: 'item-loading' }, partProps: { Item: { loading: 'true' } } },
    ]) {
      const result = runUiCode(
        { schemaVersion: 1, action: 'code', component: 'select', selection },
        snapshot,
      );
      expect(result).toMatchObject({ ok: false, diagnostics: [{ code: 'INVALID_SELECTION' }] });
    }
  });

  it('rejects unknown values and non-cartesian variant combinations', () => {
    const invalidAxis = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'button',
        selection: { dimensions: { intent: 'made-up' } },
      },
      snapshot,
    );
    expect(invalidAxis).toMatchObject({
      ok: false,
      diagnostics: [{ code: 'INVALID_SELECTION' }],
    });
    const unsupported = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'loader',
        selection: { dimensions: { variant: 'static', tone: 'brand' } },
      },
      snapshot,
    );
    expect(unsupported).toMatchObject({
      ok: false,
      diagnostics: [{ code: 'INVALID_SELECTION' }],
    });
    expect(
      runUiCode(
        { schemaVersion: 1, action: 'code', component: 'input', selection: { parts: ['Nope'] } },
        snapshot,
      ),
    ).toMatchObject({ ok: false, diagnostics: [{ code: 'INVALID_SELECTION' }] });
  });

  it('keeps recipe links while directing technical queries to real public parts', () => {
    for (const [key, owner, part] of [
      ['segment', 'segmented-control', 'Item'],
      ['cell-addon', 'cell', 'Addon'],
    ]) {
      for (const model of [contract, snapshot]) {
        for (const action of ['code', 'context'] as const) {
          expect(runUiCode({ schemaVersion: 1, action, component: key }, model)).toMatchObject({
            ok: false,
            diagnostics: [
              { code: 'COMPONENT_NOT_FOUND', message: expect.stringContaining(`.${part}`) },
            ],
          });
        }
        expect(
          runUiCode({ schemaVersion: 1, action: 'search', query: key }, model).data,
        ).toMatchObject([{ name: owner }]);
      }
      expect(getUiCodeComponent(contract, key, key === 'segment' ? 'items' : 'shared')).toBeNull();
      expect(listUiCodeComponents(contract, key).map((item) => item.name)).toEqual([owner]);
    }
    expect(
      runUiCode(
        { schemaVersion: 1, action: 'context', section: 'shared', component: 'control' },
        snapshot,
      ).ok,
    ).toBe(false);
  });

  it('returns a public owner once for a nested part and excludes recipe-only entries', () => {
    for (const [query, name, part] of [
      ['segment', 'segmented-control', 'Item'],
      ['cell-addon', 'cell', 'Addon'],
      ['List.Item', 'list', 'Item'],
      ['List.Item.Title', 'list', 'Item.Title'],
      ['Input.AddonStart', 'input', 'AddonStart'],
    ]) {
      expect(runUiCode({ schemaVersion: 1, action: 'search', query }, snapshot).data).toEqual([
        expect.objectContaining({ name, matchedParts: [part] }),
      ]);
    }
    const result = runUiCode({ schemaVersion: 1, action: 'search' }, snapshot).data as Array<{
      name: string;
    }>;
    expect(result.map((entry) => entry.name).sort()).toEqual(Object.keys(api.components).sort());
  });
  it('provides a compact search response', () => {
    const result = runUiCode({ schemaVersion: 1, action: 'search', query: 'input' }, snapshot);
    expect(result.ok).toBe(true);
    expect(result.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'input', sizes: ['400', '500', '600'] }),
      ]),
    );
    expect(JSON.stringify(result).length).toBeLessThan(JSON.stringify(snapshot).length / 10);
    expect(JSON.stringify(result.data)).not.toContain('input-addon-start');
    expect(snapshot.components.some((item) => item.name === 'input-addon-start')).toBe(false);
    for (const action of ['context', 'code'] as const) {
      expect(
        runUiCode({ schemaVersion: 1, action, component: 'input-addon-start' }, snapshot),
      ).toMatchObject({ ok: false, diagnostics: [{ code: 'COMPONENT_NOT_FOUND' }] });
    }
  });

  it('escapes image inputs, rejects unsafe sources and detects UI version drift', () => {
    const image = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'image',
        selection: { inputs: { src: '/a"b.png', alt: 'A "quoted" image' } },
      },
      snapshot,
    );
    expect(image.ok).toBe(true);
    expect(image.data).toMatchObject({
      code: expect.stringContaining('src={"/a\\"b.png"} alt={"A \\"quoted\\" image"}'),
    });
    expect(
      runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component: 'image',
          selection: { inputs: { src: '/image.png', alt: 'Image', extra: 'ignored' } },
        },
        snapshot,
      ),
    ).toMatchObject({ ok: false, diagnostics: [{ code: 'INVALID_SELECTION' }] });
    expect(
      runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component: 'image',
          selection: { inputs: { src: 'javascript:alert(1)', alt: 'Bad' } },
        },
        snapshot,
      ),
    ).toMatchObject({ ok: false, diagnostics: [{ code: 'NEEDS_INPUT' }] });
    expect(
      runUiCode(
        { schemaVersion: 1, action: 'context', component: 'image', uiVersion: '9.0.0' },
        snapshot,
      ),
    ).toMatchObject({ ok: false, diagnostics: [{ code: 'UI_VERSION_MISMATCH' }] });
  });

  it('exposes authored Root and part props and generates valid selections', () => {
    const chips = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'chips',
        selection: { props: { layout: 'single-row' } },
      },
      snapshot,
    );
    expect(chips, JSON.stringify(chips.diagnostics)).toMatchObject({ ok: true });
    expect(chips.data).toMatchObject({ code: expect.stringContaining('layout="single-row"') });
    const nav = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'nav-bar',
        selection: { partProps: { Center: { variant: 'prominent' } } },
      },
      snapshot,
    );
    expect(nav).toMatchObject({ ok: true });
    expect(nav.data).toMatchObject({
      code: expect.stringContaining('NavBar.Center variant="prominent"'),
    });
    expect(
      runUiCode({ schemaVersion: 1, action: 'context', component: 'nav-bar' }, snapshot).data,
    ).toMatchObject({
      partProps: { Center: { variant: { values: ['default', 'prominent', 'custom', 'empty'] } } },
    });
    expect(
      runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component: 'chips',
          selection: { props: { layout: 'grid' } },
        },
        snapshot,
      ),
    ).toMatchObject({ ok: false });
    expect(
      runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component: 'nav-bar',
          selection: { partProps: { Center: { variant: 'unknown' } } },
        },
        snapshot,
      ),
    ).toMatchObject({ ok: false });
  });

  it('generates Shape.Vector without duplicating Shape.Root vector', () => {
    for (const shape of ['squircle', 'circle', 'rectangle']) {
      const result = runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component: 'shape',
          selection: { partProps: { Vector: { shape } } },
        },
        snapshot,
      );
      expect(result).toMatchObject({ ok: true });
      expect(result.data).toMatchObject({
        code: `import { Shape } from '@sambl/ui';\n\n<Shape.Vector shape="${shape}" display="inline-block" width="5rem" height="5rem" backgroundColor="currentColor" />;`,
      });
    }
    expect(
      runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component: 'shape',
          selection: { partProps: { Vector: { shape: 'diamond' } } },
        },
        snapshot,
      ),
    ).toMatchObject({ ok: false, diagnostics: [{ code: 'INVALID_SELECTION' }] });
    const redundant = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'shape',
        selection: {
          props: { shape: 'circle' },
          partProps: { Vector: { shape: 'circle' } },
        },
      },
      snapshot,
    );
    expect(redundant).toMatchObject({
      ok: true,
      diagnostics: [{ code: 'REDUNDANT_SELECTION' }],
      data: {
        code: `import { Shape } from '@sambl/ui';\n\n<Shape.Vector shape="circle" display="inline-block" width="5rem" height="5rem" backgroundColor="currentColor" />;`,
        selection: { props: {}, partProps: { Vector: { shape: 'circle' } } },
        diagnostics: [expect.stringContaining('Redundant Root shape omitted')],
      },
    });
    expect(
      runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component: 'shape',
          selection: {
            props: { shape: 'circle' },
            partProps: { Vector: { shape: 'rectangle' } },
          },
        },
        snapshot,
      ),
    ).toMatchObject({ ok: false, diagnostics: [{ code: 'INVALID_SELECTION' }] });
  });

  it('resolves Shape contract dimension and Vector prop to one effective selection', () => {
    const projectContract = structuredClone(contract);
    projectContract.components.items.shape = {
      dimensions: { shape: ['squircle', 'circle', 'rectangle'] },
      dimensionOrder: ['shape'],
      layers: {},
      size: { base: {} },
      theme: {},
    };
    const project = createUiCodeReferenceSnapshot(projectContract, api);
    const equal = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'shape',
        selection: {
          dimensions: { shape: 'circle' },
          partProps: { Vector: { shape: 'circle' } },
        },
      },
      project,
    );
    expect(equal).toMatchObject({
      ok: true,
      diagnostics: [{ code: 'REDUNDANT_SELECTION' }],
      data: {
        code: `import { Shape } from '@sambl/ui';\n\n<Shape.Vector shape="circle" display="inline-block" width="5rem" height="5rem" backgroundColor="currentColor" />;`,
        selection: { dimensions: {}, partProps: { Vector: { shape: 'circle' } } },
        diagnostics: [expect.stringContaining('Redundant contract shape omitted')],
      },
    });
    expect(
      runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component: 'shape',
          selection: {
            dimensions: { shape: 'circle' },
            partProps: { Vector: { shape: 'rectangle' } },
          },
        },
        project,
      ),
    ).toMatchObject({ ok: false, diagnostics: [{ code: 'INVALID_SELECTION' }] });
  });

  it('allows empty alt for decorative Image and Markdown images', () => {
    for (const [component, dimensions] of [
      ['image', {}],
      ['markdown', { tag: 'image' }],
    ] as const) {
      const result = runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component,
          selection: { dimensions, inputs: { src: '/decorative.png', alt: '' } },
        },
        snapshot,
      );
      expect(result).toMatchObject({ ok: true });
      expect(result.data).toMatchObject({ code: expect.stringContaining('alt={""}') });
      const descriptive = runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component,
          selection: { dimensions, inputs: { src: '/decorative.png', alt: 'Meaningful image' } },
        },
        snapshot,
      );
      expect(descriptive.data).toMatchObject({
        code: expect.stringContaining('alt={"Meaningful image"}'),
      });
      expect(
        runUiCode(
          {
            schemaVersion: 1,
            action: 'code',
            component,
            selection: { dimensions, inputs: { src: '', alt: '' } },
          },
          snapshot,
        ),
      ).toMatchObject({ ok: false, diagnostics: [{ code: 'NEEDS_INPUT' }] });
      expect(
        runUiCode(
          {
            schemaVersion: 1,
            action: 'code',
            component,
            selection: { dimensions, inputs: { src: '/decorative.png', alt: '   ' } },
          },
          snapshot,
        ),
      ).toMatchObject({ ok: false, diagnostics: [{ code: 'NEEDS_INPUT' }] });
    }
  });
});
