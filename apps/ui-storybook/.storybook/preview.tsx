import '@fontsource-variable/geist';
import { type SamblConfig, SamblProvider } from '@sambl/ui';
import { loadPlatformConfig, platforms } from '@sambl/ui-config/platforms';
import type { Preview } from '@storybook/react-vite';
import { type ReactNode, useEffect, useState } from 'react';
import '../src/storybook.css';
import '../src/fonts.css';

const platformModes: readonly string[] = platforms;
const defaultPlatform = platformModes.includes('web') ? 'web' : (platformModes[0] ?? '');

function StoryEnvironment({
  children,
  theme,
  platform,
}: {
  children: ReactNode;
  theme: string;
  platform: string;
}) {
  const [loaded, setLoaded] = useState<{ platform: string; config: SamblConfig }>();
  const [error, setError] = useState<Error>();
  useEffect(() => {
    let cancelled = false;
    setError(undefined);
    void loadPlatformConfig(platform).then(
      (config) => {
        if (!cancelled) setLoaded({ platform, config });
      },
      (reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason : new Error(String(reason)));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [platform]);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.platform = platform;
    return () => {
      delete root.dataset.theme;
      delete root.dataset.platform;
    };
  }, [theme, platform]);
  if (error) throw error;
  if (!loaded || loaded.platform !== platform) {
    return <output>Loading {platform} configuration…</output>;
  }
  return (
    <SamblProvider config={loaded.config}>
      <main className="story-canvas">
        <h1 className="story-visually-hidden">Sambl UI component example</h1>
        {children}
      </main>
    </SamblProvider>
  );
}

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Token collection theme',
      toolbar: { title: 'Theme', dynamicTitle: true, items: ['light', 'dark'] },
    },
    platform: {
      description: 'Token collection platform',
      toolbar: { title: 'Platform', dynamicTitle: true, items: [...platformModes] },
    },
  },
  initialGlobals: { theme: 'light', platform: defaultPlatform },
  parameters: { layout: 'centered', a11y: { test: 'error' } },
  decorators: [
    (Story, context): ReactNode => (
      <StoryEnvironment
        theme={String(context.globals.theme ?? 'light')}
        platform={String(context.globals.platform ?? defaultPlatform)}
      >
        <Story />
      </StoryEnvironment>
    ),
  ],
};

export default preview;
