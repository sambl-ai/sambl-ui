import { Box, Button, Flex, SamblProvider } from '@sambl/ui';
import type { UiRuntimeConfig } from '@sambl/ui-config';
import { Suspense } from 'react';
import type { Root } from 'react-dom/client';
import type { ComparisonRow } from './comparison';
import { LiveExample } from './live-examples';
import type { PreviewSelection } from './preview-selection';

export type PreviewData = {
  theme: string;
  modes: Record<string, string>;
  platform?: { collection: string; mode: string };
  config: UiRuntimeConfig;
  name: string;
  section: string;
  moduleKey: string;
  selection: PreviewSelection;
  rows?: ComparisonRow[];
  responsiveKey?: string;
};
export type FrameWindow = Window & { renderSamblPreview?: (data: PreviewData) => void };
const definitions = import.meta.glob<UiRuntimeConfig['recipeDefinitions']>(
  './generated/previews/*.json',
  { import: 'default' },
);
const styles = import.meta.glob('./generated/previews/*.css');
const loads = new Map<string, Promise<UiRuntimeConfig['recipeDefinitions']>>();
async function loadRecipes(name: string) {
  const read = definitions[`./generated/previews/${name}.json`];
  const style = styles[`./generated/previews/${name}.css`];
  if (!read || !style) throw new Error(`No live assets for ${name}`);
  const [recipes] = await Promise.all([read(), style()]);
  return recipes;
}
export function attachPreview(root: Root) {
  let revision = 0;
  const frame: FrameWindow = window;
  const show = async (
    { config: base, theme, modes: _modes, platform, rows, responsiveKey, ...example }: PreviewData,
    current: number,
  ) => {
    const pending = responsiveKey
      ? Promise.resolve({})
      : (loads.get(example.name) ?? loadRecipes(example.name));
    if (!responsiveKey) loads.set(example.name, pending);
    const recipes = await pending;
    if (current !== revision) return;
    const config = { ...base, recipeDefinitions: recipes };
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.platform = platform?.mode ?? 'web';
    document.documentElement.style.colorScheme = theme === 'light' || theme === 'dark' ? theme : '';
    root.render(
      <Suspense fallback={null}>
        <SamblProvider config={config}>
          <Box
            as="main"
            id="usage"
            aria-label="Component example"
            backgroundColor="colors.layer.floor-0"
            color="colors.content.neutral-primary"
            preset="semantic.paragraph-m.default"
            className="preview-page"
            data-example={example.name}
          >
            {responsiveKey ? (
              <Flex
                width="100%"
                border="1px solid currentColor"
                paddingBlock={12}
                paddingInline={{ base: 12, [responsiveKey]: '24px' }}
                gap={8}
                {...{ [responsiveKey]: { gap: 16 } }}
              >
                <Box>Workspace</Box>
                <Box>Settings</Box>
              </Flex>
            ) : rows ? (
              <div className="ui-comparison">
                {rows.map((row) => (
                  <Box
                    as="section"
                    key={row.label}
                    className="ui-comparison-cell"
                    aria-label={row.label}
                  >
                    <Button.Root
                      size="300"
                      intent="neutral"
                      variant="tertiary"
                      onClick={row.choose}
                      aria-label={`Edit ${row.label}`}
                    >
                      <Button.Label>{row.label}</Button.Label>
                    </Button.Root>
                    <LiveExample
                      {...example}
                      moduleKey={row.moduleKey}
                      selection={{ ...row.selection, comparisonLabel: row.label }}
                    />
                  </Box>
                ))}
              </div>
            ) : (
              <LiveExample {...example} />
            )}
          </Box>
        </SamblProvider>
      </Suspense>,
    );
  };
  frame.renderSamblPreview = (data) => {
    const current = ++revision;
    void show(data, current).catch(() => {
      loads.delete(data.name);
      if (current === revision) root.render(<p role="alert">Could not load this preview.</p>);
    });
  };
  window.frameElement?.dispatchEvent(new Event('sambl-ready'));
}
