// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../../components/button';
import { createSamblSystem, type SamblConfig } from '../sambl-config';
import { SamblProvider } from '../sambl-provider';

const config = (mode: string, color: string): SamblConfig => ({
  platform: { collection: 'device', mode },
  css: `.example__root { color: ${color} }`,
  recipeDefinitions: {
    button: {
      variantKeys: ['size'],
      variantMap: { size: ['400'] },
      css: {
        className: 'example',
        defaults: {},
        base: { root: '__SAMBL_RECIPE_SELECTOR__{color:currentColor}' },
        variants: {},
        compounds: [],
      },
    },
  },
});
const web = config('web', 'red');
const watch = config('watch-os', 'blue');

afterEach(cleanup);

describe('external Sambl configuration', () => {
  it('keeps controls usable without loading a design configuration', () => {
    const onClick = vi.fn();
    const { container } = render(
      <Button.Root size="400" onClick={onClick}>
        <Button.Label>Continue</Button.Label>
      </Button.Root>,
    );
    const button = screen.getByRole('button', { name: 'Continue' });
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
    expect(button.className).toBe('');
    expect(button.hasAttribute('size')).toBe(false);
    expect(container.querySelector('style')).toBeNull();
  });

  it('replaces the active platform stylesheet and removes it on unmount', () => {
    const { rerender, unmount } = render(
      <SamblProvider config={web}>
        <Button.Root>Action</Button.Root>
      </SamblProvider>,
    );
    expect(screen.getByRole('button').className).toContain('example__root');
    expect(document.querySelectorAll('style[data-sambl-config]')).toHaveLength(1);
    expect(document.querySelector('style[data-sambl-config]')?.textContent).toBe(web.css);
    for (const next of [watch, web, watch]) {
      rerender(
        <SamblProvider config={next}>
          <Button.Root>Action</Button.Root>
        </SamblProvider>,
      );
      expect(document.querySelectorAll('style[data-sambl-config]')).toHaveLength(1);
      expect(document.querySelector('style[data-sambl-config]')?.textContent).toBe(next.css);
    }
    unmount();
    expect(document.querySelector('style[data-sambl-config]')).toBeNull();
    expect(document.querySelector('style[data-sambl-reset]')).toBeNull();
  });

  it('installs reset by default, allows opting out, and shares it with nested providers', () => {
    const { rerender } = render(
      <SamblProvider config={web}>
        <SamblProvider config={web}>
          <Button.Root>Action</Button.Root>
        </SamblProvider>
      </SamblProvider>,
    );
    expect(document.querySelectorAll('style[data-sambl-reset]')).toHaveLength(1);
    expect(document.querySelectorAll('style[data-sambl-config]')).toHaveLength(1);
    rerender(
      <SamblProvider config={web} resetCss={false}>
        <Button.Root>Action</Button.Root>
      </SamblProvider>,
    );
    expect(document.querySelector('style[data-sambl-reset]')).toBeNull();
    expect(document.querySelector('style[data-sambl-config]')).toBeTruthy();
  });

  it('renders the selected CSS and nonce on the server without importing other platforms', () => {
    const html = renderToString(
      <SamblProvider config={web} nonce="test-nonce">
        <Button.Root>Action</Button.Root>
      </SamblProvider>,
    );
    expect(html).toContain('data-sambl-config="web"');
    expect(html).toContain(web.css);
    expect(html).toContain('data-sambl-reset=""');
    expect(html).toContain('nonce="test-nonce"');
    expect(html).not.toContain(watch.css);
    expect(createSamblSystem(web)).toBe(createSamblSystem(web));
  });

  it('keeps recipes available when Vite serves the configuration CSS as an external asset', () => {
    const external = { ...web, css: '' };
    const html = renderToString(
      <SamblProvider config={external} resetCss={false}>
        <Button.Root>Action</Button.Root>
      </SamblProvider>,
    );
    expect(html).toContain('example__root');
    expect(html).not.toContain('data-sambl-config');
    const { unmount } = render(
      <SamblProvider config={external} resetCss={false}>
        <Button.Root>Action</Button.Root>
      </SamblProvider>,
    );
    expect(screen.getByRole('button').className).toContain('example__root');
    expect(document.querySelector('style[data-sambl-config]')).toBeNull();
    unmount();
  });

  it('rejects conflicting nested configurations instead of installing two platforms', () => {
    expect(() =>
      renderToString(
        <SamblProvider config={web}>
          <SamblProvider config={watch}>Conflict</SamblProvider>
        </SamblProvider>,
      ),
    ).toThrow('Switch config on the outer provider');
  });

  it('preserves custom recipes and the nonce through an otherwise empty nested provider', () => {
    const recipe = Object.assign(() => ({ root: 'custom-button' }), { variantKeys: ['size'] });
    render(
      <SamblProvider config={web} system={{ recipes: { button: recipe } }} nonce="outer-nonce">
        <SamblProvider>
          <Button.Root color="red">Action</Button.Root>
        </SamblProvider>
      </SamblProvider>,
    );
    expect(screen.getByRole('button').className).toContain('custom-button');
    expect(document.querySelector<HTMLStyleElement>('style[data-sambl-config]')?.nonce).toBe(
      'outer-nonce',
    );
    expect(
      document.querySelector<HTMLStyleElement>('style[data-precedence="sambl-overrides"]')?.nonce,
    ).toBe('outer-nonce');
  });

  it('deduplicates identical sibling providers and releases styles after the last owner', () => {
    const first = render(
      <SamblProvider config={web}>
        <Button.Root>First root</Button.Root>
      </SamblProvider>,
    );
    const second = render(
      <SamblProvider config={web}>
        <Button.Root>Second root</Button.Root>
      </SamblProvider>,
    );
    expect(document.querySelectorAll('style[data-sambl-config]')).toHaveLength(1);
    expect(document.querySelectorAll('style[data-sambl-reset]')).toHaveLength(1);
    first.unmount();
    expect(document.querySelector('style[data-sambl-config]')).toBeTruthy();
    second.unmount();
    expect(document.querySelector('style[data-sambl-config]')).toBeNull();
    expect(document.querySelector('style[data-sambl-reset]')).toBeNull();
  });

  it('prevents two independent React roots from applying conflicting platform CSS', () => {
    const first = render(<SamblProvider config={web}>Web</SamblProvider>);
    expect(() => render(<SamblProvider config={watch}>Watch</SamblProvider>)).toThrow(
      'Only one Sambl configuration can be active in a document',
    );
    first.unmount();
    const replacement = render(<SamblProvider config={watch}>Watch</SamblProvider>);
    expect(document.querySelector('style[data-sambl-config]')?.textContent).toBe(watch.css);
    replacement.unmount();
  });

  it('allows sibling providers to switch their shared configuration in the same commit', () => {
    const tree = (active: SamblConfig) => (
      <>
        <SamblProvider config={active}>First</SamblProvider>
        <SamblProvider config={active}>Second</SamblProvider>
      </>
    );
    const { rerender } = render(tree(web));
    rerender(tree(watch));
    expect(document.querySelectorAll('style[data-sambl-config]')).toHaveLength(1);
    expect(document.querySelector('style[data-sambl-config]')?.textContent).toBe(watch.css);
  });

  it('replaces responsive recipe and style-prop CSS when platform breakpoints change', () => {
    const browser = { ...web, conditions: { md: [{ query: '@media (min-width: 600px)' }] } };
    const wearable = { ...watch, conditions: { md: [{ query: '@media (min-width: 800px)' }] } };
    const tree = (active: SamblConfig) => (
      <SamblProvider config={active}>
        <Button.Root size={{ base: '400', md: '400' }} padding={{ base: '4px', md: '12px' }}>
          Action
        </Button.Root>
      </SamblProvider>
    );
    const styles = () =>
      [...document.querySelectorAll('style[data-sambl-managed]')]
        .filter((element) =>
          ['sambl-recipes', 'sambl-overrides'].includes(
            element.getAttribute('data-precedence') ?? '',
          ),
        )
        .map((element) => element.textContent)
        .sort();
    const { rerender, unmount } = render(tree(browser));
    const initial = styles();
    expect(initial).toHaveLength(2);
    for (const active of [wearable, browser, wearable, browser]) {
      rerender(tree(active));
      expect(styles()).toHaveLength(2);
      if (active === browser) expect(styles()).toEqual(initial);
      else {
        for (const previous of initial) expect(styles()).not.toContain(previous);
      }
    }
    unmount();
    expect(styles()).toEqual([]);
  });
});
