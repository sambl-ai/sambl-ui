// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { StrictMode, useLayoutEffect } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSamblElement } from '../create-sambl-element';
import { RecipeScope } from '../recipe-context';
import { recipeCss } from '../responsive-recipes';
import { RuntimeStyle } from '../runtime-style';
import { SamblProvider } from '../sambl-provider';

afterEach(cleanup);

const styles = () => document.head.querySelectorAll<HTMLStyleElement>('style[data-sambl-managed]');
const css = '.example{color:rebeccapurple}';
const common = { id: 'example', css, precedence: 'sambl-overrides' };

describe('managed runtime styles', () => {
  it('shares one style across StrictMode consumers and independent roots until the last unmount', () => {
    const consumers = Array.from({ length: 20 }, (_, index) => `consumer-${index}`);
    const first = render(
      <StrictMode>
        {consumers.map((consumer) => (
          <RuntimeStyle {...common} key={consumer} />
        ))}
      </StrictMode>,
    );
    const second = render(<RuntimeStyle {...common} />);
    expect(styles()).toHaveLength(1);
    const element = styles()[0];
    first.unmount();
    expect(styles()).toHaveLength(1);
    expect(styles()[0]).toBe(element);
    second.unmount();
    expect(styles()).toHaveLength(0);
  });

  it('replaces obsolete CSS and preserves an old style only while another consumer needs it', () => {
    const shared = render(<RuntimeStyle {...common} />);
    const changed = render(<RuntimeStyle {...common} />);
    changed.rerender(<RuntimeStyle {...common} css=".example{color:blue}" />);
    expect(styles()).toHaveLength(2);
    shared.unmount();
    expect(styles()).toHaveLength(1);
    expect(styles()[0]?.textContent).toBe('.example{color:blue}');
    for (const color of ['red', 'green', 'blue']) {
      changed.rerender(<RuntimeStyle {...common} css={`.example{color:${color}}`} />);
      expect(styles()).toHaveLength(1);
      expect(styles()[0]?.textContent).toBe(`.example{color:${color}}`);
    }
    changed.unmount();
    expect(styles()).toHaveLength(0);
  });

  it('installs CSS before layout effects and preserves cascade order regardless of mounting order', () => {
    const observed = vi.fn();
    function InspectStyles() {
      useLayoutEffect(() => {
        observed([...styles()].map((style) => style.getAttribute('data-precedence')));
      }, []);
      return null;
    }
    render(
      <>
        <RuntimeStyle {...common} />
        <RuntimeStyle {...common} id="recipe" precedence="sambl-recipes" />
        <RuntimeStyle {...common} id="reset" precedence="sambl-reset" />
        <RuntimeStyle {...common} id="config" precedence="sambl-config" />
        <InspectStyles />
      </>,
    );
    expect(observed).toHaveBeenCalledWith([
      'sambl-reset',
      'sambl-config',
      'sambl-recipes',
      'sambl-overrides',
    ]);
  });

  it('preserves CSP nonces and provider markers without merging different nonce resources', () => {
    render(
      <>
        <RuntimeStyle {...common} nonce="first" data-sambl-config="web" />
        <RuntimeStyle {...common} nonce="second" data-sambl-config="web" />
        <RuntimeStyle {...common} id="reset" nonce="first" data-sambl-reset="" />
      </>,
    );
    expect(styles()).toHaveLength(3);
    expect(
      [...document.head.querySelectorAll<HTMLStyleElement>('style[data-sambl-config]')].map(
        (style) => style.nonce,
      ),
    ).toEqual(['first', 'second']);
    expect(document.head.querySelector('style[data-sambl-reset]')?.getAttribute('nonce')).toBe(
      'first',
    );
  });

  it('renders server CSS without mutating the document or creating permanent React resources', () => {
    const html = renderToString(
      <RuntimeStyle {...common} nonce="server-nonce" data-sambl-config="web" />,
    );
    expect(html).toContain(css);
    expect(html).toContain('nonce="server-nonce"');
    expect(html).toContain('data-sambl-config="web"');
    expect(html).toContain('data-sambl-precedence="sambl-overrides"');
    expect(html).not.toContain('data-precedence=');
    expect(html).not.toContain('data-sambl-managed');
    expect(styles()).toHaveLength(0);
  });

  it('supports external server CSS without style nodes in the hydration root', async () => {
    function RemoveStaticStyles() {
      useLayoutEffect(() => {
        document.head.querySelectorAll('style[data-sambl-ssr-static]').forEach((style) => {
          style.remove();
        });
      }, []);
      return null;
    }
    const tree = (
      <StrictMode>
        <SamblProvider resetCss={false} serverStylePlacement="external">
          <RuntimeStyle {...common} nonce="external-nonce" />
          <SamblProvider resetCss={false}>
            <RuntimeStyle {...common} nonce="external-nonce" />
          </SamblProvider>
          <div>Content</div>
          <RemoveStaticStyles />
        </SamblProvider>
      </StrictMode>
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(tree);
    document.body.append(container);
    expect(container.querySelector('style')).toBeNull();
    const fallback = document.createElement('style');
    fallback.dataset.samblSsrStatic = '';
    fallback.nonce = 'external-nonce';
    fallback.textContent = css;
    document.head.append(fallback);
    const onRecoverableError = vi.fn();
    const root = hydrateRoot(container, tree, { onRecoverableError });
    try {
      await act(async () => {});
      expect(styles()).toHaveLength(1);
      expect(styles()[0]?.nonce).toBe('external-nonce');
      expect(document.querySelector('style[data-sambl-ssr-static]')).toBeNull();
      expect(onRecoverableError).not.toHaveBeenCalled();
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
    expect(styles()).toHaveLength(0);
  });

  it('hydrates server fallbacks into one shared style and removes it after unmount', async () => {
    const tree = (
      <StrictMode>
        <RuntimeStyle {...common} nonce="hydration-nonce" />
        <div>Content</div>
        <RuntimeStyle {...common} nonce="hydration-nonce" />
      </StrictMode>
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(tree);
    document.body.append(container);
    expect(container.querySelectorAll('style')).toHaveLength(2);
    const onRecoverableError = vi.fn();
    const root = hydrateRoot(container, tree, { onRecoverableError });
    try {
      await act(async () => {});
      expect(styles()).toHaveLength(1);
      expect(container.querySelector('style')).toBeNull();
      expect(styles()[0]?.nonce).toBe('hydration-nonce');
      expect(styles()[0]?.textContent).toBe(css);
      expect(onRecoverableError).not.toHaveBeenCalled();
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
    expect(styles()).toHaveLength(0);
  });

  it('releases responsive element and recipe styles when the provider conditions change', () => {
    const Element = createSamblElement('div');
    const tree = (width: number) => (
      <SamblProvider
        resetCss={false}
        system={{ recipes: {}, conditions: { md: [{ query: `@media (min-width: ${width}px)` }] } }}
      >
        <RecipeScope
          name="example"
          slots={{
            root: `example-${width}`,
            [recipeCss]: `@media(min-width:${width}px){.example-${width}{color:red}}`,
          }}
        >
          <Element padding={{ md: '10px' }}>Content</Element>
        </RecipeScope>
      </SamblProvider>
    );
    const { rerender, unmount } = render(tree(600));
    expect(styles()).toHaveLength(2);
    expect([...styles()].every((style) => style.textContent?.includes('600px'))).toBe(true);
    for (const width of [720, 800, 720]) {
      rerender(tree(width));
      expect(styles()).toHaveLength(2);
      expect([...styles()].every((style) => style.textContent?.includes(`${width}px`))).toBe(true);
      expect([...styles()].some((style) => style.textContent?.includes('600px'))).toBe(false);
    }
    unmount();
    expect(styles()).toHaveLength(0);
  });
});
