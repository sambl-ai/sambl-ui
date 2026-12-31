import { SamblProvider } from '@sambl/ui';
import config from '@sambl/ui-config/web';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { StarterHome } from '..';

function renderStarter(framework: 'Next.js' | 'TanStack Start', layout: 'single' | 'monorepo') {
  return renderToStaticMarkup(
    <SamblProvider config={config}>
      <StarterHome framework={framework} packageManager="pnpm" layout={layout} />
    </SamblProvider>,
  );
}

describe('starter page', () => {
  it('renders an accessible page with live Sambl parts and practical commands', () => {
    const html = renderStarter('Next.js', 'single');
    expect(html).toContain('<main');
    expect(html).toMatch(/<h1[^>]*>Start building with <span>Sambl UI\.<\/span><\/h1>/);
    expect(html).toContain('aria-label="Page navigation"');
    expect(html).toContain('href="#workspace"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('<svg');
    expect(html).toContain('pnpm sambl-ui-gen code button');
    expect(html).toContain('pnpm sambl-ui-config init ./project-contract.json');
    expect(html).toContain('src/app/page.tsx');
    expect(html).toContain('src/providers.tsx');
  });

  it('shows framework and layout specific files and call to action', () => {
    const html = renderStarter('TanStack Start', 'monorepo');
    expect(html).toContain('Your TanStack Start project is ready');
    expect(html).toContain('apps/web/src/routes/index.tsx');
    expect(html).toContain('apps/web/src/routes/__root.tsx');
    expect(html).toContain('cd apps/web &amp;&amp; pnpm sambl-ui-gen code button');
    expect(html).toContain('from the repository root');
  });
});
