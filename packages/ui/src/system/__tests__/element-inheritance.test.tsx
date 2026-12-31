// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Board } from '../../components/board';
import { Button } from '../../components/button';
import { Tappable } from '../../components/tappable';
import { defaultSystem } from '../../generated/system';
import { createSamblElement } from '../create-sambl-element';
import { mergeElementDefaults } from '../element-defaults';
import { SamblProvider } from '../sambl-provider';
import type { SamblSystem } from '../system.types';
import { renderWithDesign } from './test-design-provider';

afterEach(cleanup);

const system: SamblSystem = {
  recipes: defaultSystem.recipes,
  conditions: { md: [{ query: '@media (min-width: 600px)' }] },
};
const Card = createSamblElement(Board.Root, { padding: '8px', borderRadius: '12px' });
const SpaciousCard = createSamblElement(Card, { padding: '16px', md: { padding: '24px' } });
const Action = createSamblElement(Tappable, { padding: '12px' });

describe('element inheritance', () => {
  it('combines responsive inheritance before serializing a single override class', () => {
    const markup = renderToString(
      <SamblProvider system={system} resetCss={false}>
        <SpaciousCard padding={{ md: '32px' }}>Card</SpaciousCard>
      </SamblProvider>,
    );
    expect(markup).toContain('padding:16px');
    expect(markup).toContain('padding:32px');
    expect(markup).toContain('border-radius:12px');
    expect(markup).not.toContain('padding:8px');
    expect(markup).not.toContain('padding:24px');
    expect(markup.match(/<style /g)).toHaveLength(1);
    expect(markup).toContain('data-sambl-root="board"');
  });

  it('keeps inherited recipe classes, polymorphic refs and child part context', () => {
    const ref = createRef<HTMLElement>();
    renderWithDesign(
      <SpaciousCard as="section" ref={ref} data-testid="card" style={{ padding: 40 }}>
        <Board.Items data-testid="items">Content</Board.Items>
      </SpaciousCard>,
    );
    const card = screen.getByTestId('card');
    expect(ref.current).toBe(card);
    expect(card.tagName).toBe('SECTION');
    expect(card.className).toContain('board__root');
    expect(screen.getByTestId('items').className).toContain('board__items');
    expect(card.style.padding).toBe('40px');
    expect(card.hasAttribute('padding')).toBe(false);
    expect(card.hasAttribute('md')).toBe(false);
    expect(card.className.match(/sambl-style-/g)).toHaveLength(1);
  });

  it('retains Tappable button defaults, native disabled behavior and events', () => {
    const click = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    const { rerender } = render(
      <Action ref={ref} onClick={click}>
        Action
      </Action>,
    );
    const button = screen.getByRole('button', { name: 'Action' });
    expect(ref.current).toBe(button);
    expect(button.getAttribute('type')).toBe('button');
    fireEvent.click(button);
    expect(click).toHaveBeenCalledTimes(1);
    rerender(
      <Action disabled onClick={click}>
        Action
      </Action>,
    );
    fireEvent.click(button);
    expect(click).toHaveBeenCalledTimes(1);
    expect(button.hasAttribute('disabled')).toBe(true);
  });

  it('preserves a slotted child, its ref and disabled link behavior', () => {
    const parentClick = vi.fn();
    const childClick = vi.fn();
    const parentRef = createRef<HTMLButtonElement>();
    const childRef = createRef<HTMLAnchorElement>();
    render(
      <Action asChild disabled ref={parentRef} onClick={parentClick}>
        <a href="/destination" ref={childRef} onClick={childClick}>
          Slotted link
        </a>
      </Action>,
    );
    const link = screen.getByRole('link', { name: 'Slotted link' });
    fireEvent.click(link);
    expect(childRef.current).toBe(link);
    expect(parentRef.current).toBe(link);
    expect(link.getAttribute('aria-disabled')).toBe('true');
    expect(link.hasAttribute('disabled')).toBe(false);
    expect(parentClick).not.toHaveBeenCalled();
    expect(childClick).not.toHaveBeenCalled();
  });

  it('gives caller style values priority across grouped and property media syntax', () => {
    expect(
      mergeElementDefaults(
        [
          { padding: { base: '8px', md: '12px' }, md: { gap: '4px' } },
          { md: { padding: '24px' } },
          { padding: { md: '32px' } },
        ],
        ['md'],
      ),
    ).toEqual({ padding: { base: '8px', md: '32px' }, gap: { md: '4px' } });
  });

  it('retains default native and recipe props through multiple typed extensions', () => {
    const StyledButton = createSamblElement(createSamblElement(Button.Root, { padding: '4px' }));
    const ref = createRef<HTMLAnchorElement>();
    const valid = (
      <StyledButton as="a" href="/destination" ref={ref} size="300">
        Link
      </StyledButton>
    );
    const disabledLink = <Action as="a" href="/destination" ref={ref} disabled />;
    const directDisabledLink = <Tappable as="a" href="/destination" disabled />;
    expect(valid.props.size).toBe('300');
    expect(disabledLink.props.disabled).toBe(true);
    expect(directDisabledLink.props.disabled).toBe(true);
    // @ts-expect-error The recipe size remains a generated union on a polymorphic extension.
    const invalidSize = <StyledButton as="a" href="/destination" size="unknown-size" />;
    // @ts-expect-error The default button element does not accept anchor-only href.
    const invalidNative = <Action href="/destination" />;
    expect(invalidSize.props.size).toBe('unknown-size');
    expect(invalidNative.props.href).toBe('/destination');
  });

  it('forwards grouped recipe axes to the base while handling grouped styles once', () => {
    const StyledButton = createSamblElement(Button.Root, { padding: '8px' });
    const html = renderToString(
      <SamblProvider system={system} resetCss={false}>
        <StyledButton size="300" md={{ size: '500', variant: 'primary', padding: '20px' }}>
          Save
        </StyledButton>
      </SamblProvider>,
    );
    expect(html).toContain('@media (width: 600px)');
    expect(html).toContain('padding:20px');
    expect(html).not.toContain('md=');
    expect(html).not.toContain('size=');
    expect(html).toContain('sambl-recipe-');
  });

  it('keeps derived and caller declarations after inherited shorthand properties', () => {
    const Base = createSamblElement('div', { paddingInline: '20px', padding: '8px' });
    const Derived = createSamblElement(Base, { paddingInline: '4px' });
    const inherited = renderToString(<Derived />);
    const overridden = renderToString(<Derived padding="16px" />);
    expect(inherited).toContain('padding:8px;padding-inline:4px');
    expect(overridden).toContain('padding-inline:4px;padding:16px');
  });

  it('inherits boxSize across extensions and grouped conditions', () => {
    const Base = createSamblElement('div', { boxSize: { base: 20, md: 30 } });
    const Derived = createSamblElement(Base, { md: { boxSize: 40 } });
    const markup = renderToString(
      <SamblProvider system={system} resetCss={false}>
        <Derived boxSize={{ base: 50 }} width={{ md: 60 }} />
      </SamblProvider>,
    );
    expect(markup).toContain('height:50px;width:50px');
    expect(markup).toContain('height:40px;width:60px');
    expect(markup).not.toContain('width:20px');
    expect(markup).not.toContain('width:30px');
    expect(markup).not.toContain('width:40px');
    expect(markup).not.toContain('boxSize=');
  });

  it('lets caller boxSize replace inherited width and height defaults', () => {
    const Element = createSamblElement('div', { width: 64, height: 32 });
    const markup = renderToString(<Element boxSize={16} />);
    expect(markup).toContain('width:16px;height:16px');
    expect(markup).not.toContain('width:64px');
    expect(markup).not.toContain('height:32px');
  });
});
