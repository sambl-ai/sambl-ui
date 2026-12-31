// @vitest-environment jsdom

import postcss from 'postcss';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { defaultSystem } from '../../../generated/system';
import { SamblProvider } from '../../../system/sambl-provider';
import type { SamblSystem } from '../../../system/system.types';
import { FlexButton } from '../../flex-button';
import { Button } from '../button';

const system: SamblSystem = {
  recipes: defaultSystem.recipes,
  conditions: { md: [{ query: '@media (min-width: 600px)' }] },
};

function loaderAppearance(markup: string) {
  const container = document.createElement('div');
  container.innerHTML = markup;
  const loader = container.querySelector('[data-sambl-root="loader"]');
  const dynamicClass = loader?.className.match(/sambl-recipe-[\w-]+-root/)?.[0];
  const styles = [...container.querySelectorAll('style')];
  const loaderId = dynamicClass?.replace(/-root$/, '');
  const rules: string[] = [];
  for (const style of styles) {
    const hrefs = style.getAttribute('data-href')?.split(' ') ?? [];
    expect(hrefs.every((href) => /^sambl-recipe-[\w-]+$/.test(href))).toBe(true);
    postcss.parse(style.textContent ?? '').walkRules((rule) => {
      if (!loaderId || !rule.selector.includes(`.${loaderId}-`)) return;
      const conditions: string[] = [];
      let parent = rule.parent;
      while (parent?.type === 'atrule') {
        conditions.unshift(`@${parent.name} ${parent.params}`);
        parent = parent.parent;
      }
      rules.push(`${conditions.join(' ')} ${rule.toString()}`);
    });
  }
  return {
    dynamicClass,
    css: rules.join('\n'),
  };
}

describe('ActionLoader grouped responsive variants', () => {
  it('matches explicit responsive variant and intent when Button uses a media group', () => {
    const grouped = renderToString(
      <SamblProvider system={system} resetCss={false}>
        <Button.Root
          loading
          variant={{ base: 'primary', md: 'tertiary' }}
          intent="brand"
          md={{ variant: 'secondary', intent: 'neutral' }}
        />
      </SamblProvider>,
    );
    const explicit = renderToString(
      <SamblProvider system={system} resetCss={false}>
        <Button.Root
          loading
          variant={{ base: 'primary', md: 'secondary' }}
          intent={{ base: 'brand', md: 'neutral' }}
        />
      </SamblProvider>,
    );
    const groupedLoader = loaderAppearance(grouped);
    const explicitLoader = loaderAppearance(explicit);
    expect(groupedLoader.dynamicClass).toBeTruthy();
    expect(groupedLoader.dynamicClass).toBe(explicitLoader.dynamicClass);
    expect(groupedLoader.css).toBe(explicitLoader.css);
    expect(groupedLoader.css).toContain('@media (width: 600px)');
  });

  it('matches explicit responsive intent for a FlexButton media group', () => {
    const grouped = renderToString(
      <SamblProvider system={system} resetCss={false}>
        <FlexButton.Root loading intent="brand" md={{ intent: 'neutral' }} />
      </SamblProvider>,
    );
    const explicit = renderToString(
      <SamblProvider system={system} resetCss={false}>
        <FlexButton.Root loading intent={{ base: 'brand', md: 'neutral' }} />
      </SamblProvider>,
    );
    const groupedLoader = loaderAppearance(grouped);
    expect(groupedLoader.dynamicClass).toBe(loaderAppearance(explicit).dynamicClass);
    expect(groupedLoader.css).toContain('@media (width: 600px)');
  });

  it('keeps default on-tone and brand before an md-only grouped override', () => {
    const grouped = renderToString(
      <SamblProvider system={system} resetCss={false}>
        <Button.Root loading md={{ variant: 'secondary', intent: 'neutral' }} />
      </SamblProvider>,
    );
    const explicit = renderToString(
      <SamblProvider system={system} resetCss={false}>
        <Button.Root
          loading
          variant={{ base: 'primary', md: 'secondary' }}
          intent={{ base: 'brand', md: 'neutral' }}
        />
      </SamblProvider>,
    );
    expect(loaderAppearance(grouped).dynamicClass).toBe(loaderAppearance(explicit).dynamicClass);
    expect(loaderAppearance(grouped).css).toBe(loaderAppearance(explicit).css);
  });
});
