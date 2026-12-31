import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { createDefaultTokenContract } from '@sambl/token-contract';
import { compileUiConfig } from '@sambl/ui-config';
import { describe, expect, it } from 'vitest';

const execFileAsync = promisify(execFile);

describe('contract-generated component props', () => {
  it('replaces baked variants with the consumer contract in TypeScript', async () => {
    const contract = createDefaultTokenContract();
    delete contract.modeCollections['size-class']?.role;
    contract.modeCollections.viewport = {
      modes: ['mobile', 'desktop'],
      role: 'media',
      media: {
        breakpoints: {
          mobile: { minWidth: '0px', maxWidth: '699px' },
          desktop: { minWidth: '700px' },
        },
      },
    };
    const sizes = contract.components.items.button.size;
    contract.components.items.button.size = { micro: sizes['400'], macro: sizes['500'] };
    const result = compileUiConfig(contract, {
      components: {
        button: { variants: { density: { compact: { root: { paddingInline: '4px' } } } } },
      },
    });
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    const typegen = result.files['sambl/recipe-types.ts'];
    if (!typegen) throw new Error('Missing generated recipe types');

    const directory = await mkdtemp(join(process.cwd(), '.typegen-test-'));
    try {
      await writeFile(join(directory, 'recipe-types.ts'), typegen);
      await writeFile(
        join(directory, 'style-types.ts'),
        result.files['sambl/style-types.ts'] ?? '',
      );
      await writeFile(join(directory, 'config.ts'), result.files['sambl/config.ts'] ?? '');
      await writeFile(
        join(directory, 'style-system.ts'),
        result.files['sambl/style-system.ts'] ?? '',
      );
      const recipeNames = [
        ...new Set(
          [...(result.files['sambl/config.ts'] ?? '').matchAll(/recipeCss\.([A-Za-z0-9_]+)/g)].map(
            (match) => match[1] ?? '',
          ),
        ),
      ];
      await writeFile(
        join(directory, 'recipe-css.ts'),
        recipeNames.map((name) => `export const ${name} = {} as const;`).join('\n'),
      );
      await writeFile(
        join(directory, 'consumer.ts'),
        `import config from './config';
import type { ComponentProps } from 'react';
import { Checkbox, Radio, SegmentedControl, Select, createListCollection, createToaster } from '@sambl/ui';
import type { ButtonRootProps, CellRootProps, InlineInputRootProps, SegmentedControlRootProps, TypographyPreset, SemanticTextProps, FieldRootProps, CharacterCountProps, NotificationProviderProps } from '@sambl/ui';
const valid: ButtonRootProps = { size: 'micro', density: 'compact', type: 'button', marginBlockStart: { mobile: '300', desktop: '20px', maxMobile: '0px' } };
const preset: TypographyPreset = 'compact.300.accent';
const notification: NotificationProviderProps = { toaster: createToaster({ placement: 'top-start' }), preset: 'compact.300.accent', children: () => null };
// @ts-expect-error NotificationProvider presets follow generated typography names.
const badNotificationPreset: NotificationProviderProps = { toaster: createToaster({ placement: 'top-start' }), preset: 'unknown.style', children: () => null };
const select: ComponentProps<typeof Select.Root<string>> = { collection: createListCollection({ items: ['choice'] }), preset: 'compact.300.accent' };
// @ts-expect-error Select presets follow generated typography names.
const badSelectPreset: ComponentProps<typeof Select.Root<string>> = { collection: createListCollection({ items: ['choice'] }), preset: 'unknown.style' };
const cell: CellRootProps = { size: 'lg' };
const segmentPosition: ComponentProps<typeof SegmentedControl.Item> = { value: 'option', position: 'absolute' };
const itemContent: ComponentProps<typeof SegmentedControl.Item.Content> = { asChild: true, preset: 'compact.300.accent' };
const semantic: SemanticTextProps = { variant: { base: 'header-xl', desktop: 'paragraph-m' }, style: { opacity: 0.8 }, mobile: { variant: 'compact-m' } };
// @ts-expect-error Semantic Text uses its contract's style axis, not an invented size.
const badSemantic: SemanticTextProps = { size: 'header-xl' };
// @ts-expect-error Field interaction is native state, not a Figma state prop.
const badFieldState: FieldRootProps = { state: 'hover' };
// @ts-expect-error CharacterCount accepts error, not a Figma semanticState.
const badCountState: CharacterCountProps = { semanticState: 'error' };
// @ts-expect-error Native checkbox input is internal.
Checkbox.HiddenInput;
// @ts-expect-error Native radio input is internal.
Radio.ItemHiddenInput;
// @ts-expect-error Native segmented input is internal.
SegmentedControl.ItemHiddenInput;
// @ts-expect-error Media keys come from the consumer contract.
const badMedia: ButtonRootProps = { padding: { imaginary: '20px' } };
// @ts-expect-error Typography presets come from semantic.typography.
const badPreset: TypographyPreset = 'unknown.style';
// @ts-expect-error The baked size is absent from the custom contract.
const oldSize: ButtonRootProps = { size: '700' };
// @ts-expect-error Density is limited to generated config values.
const badDensity: ButtonRootProps = { density: 'spacious' };
// @ts-expect-error Undeclared recipe axes are unavailable.
const badAxis: ButtonRootProps = { unsupported: 'x' };
// @ts-expect-error Filled is derived from the editable control, not an InlineInput variant.
const badFilled: InlineInputRootProps = { isFilled: true };
// @ts-expect-error Segment count follows children, not a SegmentedControl prop.
const badSegments: SegmentedControlRootProps = { segments: 3 };
// @ts-expect-error Figma addon size is not a public Cell prop.
const badAddonSize: CellRootProps = { addonSize: 'sm' };
// @ts-expect-error Item content presets are generated contract literals.
const badItemPreset: ComponentProps<typeof SegmentedControl.Item.Content> = { preset: 'unknown.style' };
void [config, valid, oldSize, badDensity, badAxis, preset, notification, badNotificationPreset, select, badSelectPreset, badMedia, badPreset, cell, segmentPosition, itemContent, badFilled, badSegments, badAddonSize, badItemPreset, semantic, badSemantic, badFieldState, badCountState];
`,
      );
      await writeFile(
        join(directory, 'tsconfig.json'),
        JSON.stringify({
          compilerOptions: {
            target: 'ES2022',
            module: 'ESNext',
            moduleResolution: 'Bundler',
            jsx: 'react-jsx',
            strict: true,
            noEmit: true,
            skipLibCheck: true,
            allowJs: true,
          },
          files: ['./consumer.ts', resolve(process.cwd(), 'src/assets.d.ts')],
        }),
      );
      try {
        await execFileAsync(
          resolve(process.cwd(), 'node_modules/.bin/tsc'),
          ['-p', join(directory, 'tsconfig.json')],
          { timeout: 25_000, killSignal: 'SIGKILL' },
        );
      } catch (error) {
        if (error instanceof Error && 'stdout' in error && typeof error.stdout === 'string')
          throw new Error(error.stdout, { cause: error });
        throw error;
      }
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }, 30_000);
});
