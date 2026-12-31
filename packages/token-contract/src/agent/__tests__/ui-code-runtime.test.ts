import { expect, it } from 'vitest';
import { createDefaultTokenContract } from '../../defaults';
import { createUiCodeReferenceSnapshot, runUiCode } from '../../ui-code';
import { emittedUiImports } from '../ui-code-runtime';

const snapshot = createUiCodeReferenceSnapshot(createDefaultTokenContract(), {
  schemaVersion: 1,
  components: {
    button: { exportName: 'Button', parts: ['Root', 'Icon', 'Label'], rootElement: 'button' },
    icon: { exportName: 'Icon', parts: [] },
    'tab-bar': {
      exportName: 'TabBar',
      parts: ['Root', 'Groups', 'Group', 'Items', 'Item', 'ItemIcon', 'ItemContent'],
    },
    select: {
      exportName: 'Select',
      parts: ['Root', 'HiddenSelect', 'Item', 'ItemText', 'Trigger', 'Portal'],
    },
  },
});

it.each([
  ['icons-horizontal', 'row'],
  ['icons-vertical', 'column'],
])('renders tab bar %s with a separate icon and label in %s direction', (example, direction) => {
  const result = runUiCode(
    { schemaVersion: 1, action: 'code', component: 'tab-bar', selection: { inputs: { example } } },
    snapshot,
  );
  expect(result).toMatchObject({ ok: true });
  if (!result.ok || !result.data || typeof result.data !== 'object' || !('code' in result.data))
    return;
  expect(result.data.code).toContain(`flexDirection="${direction}"`);
  expect(result.data.code).toMatch(
    /<TabBar\.ItemIcon><Icon aria-hidden="true" \/><\/TabBar\.ItemIcon>\s*<TabBar\.ItemContent>/,
  );
});

it.each([
  { component: 'button', example: undefined, components: ['Button'] },
  { component: 'button', example: 'icon-start', components: ['Button'] },
  { component: 'button', example: 'shortcut', components: ['Button', 'Box'] },
  { component: 'icon', example: 'packs', components: ['Box', 'Typography', 'VStack'] },
  {
    component: 'select',
    example: 'custom',
    components: ['Button', 'Select', 'createListCollection', 'Flex', 'Typography', 'VStack'],
  },
])(
  'reports the runtime imports for $component ($example)',
  ({ component, example, components }) => {
    const selection = example ? { inputs: { example } } : undefined;
    const result = runUiCode({ schemaVersion: 1, action: 'code', component, selection }, snapshot);
    expect(result).toMatchObject({
      ok: true,
      data: {
        runtime: {
          components,
          command:
            'pnpm sambl-ui-config --entry ./src/main.tsx --platform web --runtime-out ./src/sambl-config.ts',
        },
      },
    });
  },
);

it('deduplicates value exports in import order and ignores types, other modules and JSX values', () => {
  const code = `import type { ButtonProps } from '@sambl/ui';
import { PlusIcon } from '@sambl/icons';
import {
  Button as Save,
  type TextareaProps,
  createToaster as notify,
} from "@sambl/ui";
import { useState } from 'react';
import { Button, Flex } from '@sambl/ui';

<Save.Label>import { Board } from '@sambl/ui'</Save.Label>;`;
  expect(emittedUiImports(code)).toEqual(['Button', 'createToaster', 'Flex']);
});

it.each(['packs', 'mono', 'color'])('imports the requested icon sets for %s', (example) => {
  const result = runUiCode(
    {
      schemaVersion: 1,
      action: 'code',
      component: 'icon',
      selection: { inputs: { example } },
    },
    snapshot,
  );
  if (
    !result.ok ||
    !result.data ||
    typeof result.data !== 'object' ||
    !('code' in result.data) ||
    typeof result.data.code !== 'string'
  )
    throw new Error('Expected a gallery');
  for (const pack of ['mono', 'color']) {
    expect(result.data.code.includes(`from '@sambl/icons/${pack}'`)).toBe(
      example === 'packs' || example === pack,
    );
  }
  expect(result.data.code).not.toContain("from '@sambl/icons'");
});
