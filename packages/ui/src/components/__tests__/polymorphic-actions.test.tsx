// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithDesign } from '../../system/__tests__/test-design-provider';
import { Button } from '../button';
import { Chips } from '../chips';
import { Field } from '../field';
import { FlexButton } from '../flex-button';
import { Input } from '../input';
import { Link } from '../link';
import { SegmentedControl } from '../segmented-control';
import { Shape } from '../shape';

import { Tabs } from '../tabs';
import { Tappable } from '../tappable';

afterEach(cleanup);

describe('polymorphic action roots', () => {
  it('slots one Button child and merges its ref, handlers, class and style', () => {
    const ref = createRef<HTMLAnchorElement>();
    const onRootClick = vi.fn();
    const onChildClick = vi.fn();
    renderWithDesign(
      <Button.Root asChild className="root-extra" style={{ color: 'red' }} onClick={onRootClick}>
        <a
          href="/button"
          className="child-extra"
          onClick={(event) => {
            event.preventDefault();
            onChildClick();
          }}
          ref={ref}
        >
          Go
        </a>
      </Button.Root>,
    );
    const link = screen.getByRole('link', { name: 'Go' });
    expect(ref.current).toBe(link);
    expect(link.className).toContain('button__root');
    expect(link.className).toContain('root-extra');
    expect(link.className).toContain('child-extra');
    expect(link.style.color).toBe('red');
    expect(link.querySelector('[data-sambl-button-label]')).toBeNull();
    expect(link.querySelector('.button__focus-ring')).toBeNull();
    fireEvent.click(link);
    expect(onRootClick).toHaveBeenCalledOnce();
    expect(onChildClick).toHaveBeenCalledOnce();
  });

  it('renders a native Button link without injecting the button type', () => {
    render(
      <Button.Root as="a" href="/native" target="_blank">
        Native link
      </Button.Root>,
    );
    const link = screen.getByRole('link', { name: 'Native link' });
    expect(link.getAttribute('href')).toBe('/native');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('type')).toBeNull();
  });

  it('keeps native anchor props on every action root', () => {
    render(
      <>
        <FlexButton.Root as="a" href="#flex" target="_self">
          Flex link
        </FlexButton.Root>
        <Tappable as="a" href="#tap" target="_self">
          Tap link
        </Tappable>
      </>,
    );
    for (const [name, href] of [
      ['Flex link', '#flex'],
      ['Tap link', '#tap'],
    ]) {
      const link = screen.getByRole('link', { name });
      expect(link.getAttribute('href')).toBe(href);
      expect(link.getAttribute('target')).toBe('_self');
      expect(link.getAttribute('type')).toBeNull();
    }
  });

  it('keeps Button and FlexButton busy and non-activating in slotted links', () => {
    const buttonClick = vi.fn();
    const flexClick = vi.fn();
    render(
      <>
        <Button.Root asChild loading onClick={buttonClick}>
          <a href="/busy-button">Save</a>
        </Button.Root>
        <FlexButton.Root asChild loading onClick={flexClick}>
          <a href="/busy-flex">Continue</a>
        </FlexButton.Root>
      </>,
    );
    for (const link of screen.getAllByRole('link')) {
      expect(link.getAttribute('aria-busy')).toBe('true');
      expect(link.getAttribute('aria-disabled')).toBe('true');
      expect(link.querySelector('[aria-hidden="true"]')).toBeTruthy();
      expect(fireEvent.click(link)).toBe(false);
    }
    expect(buttonClick).not.toHaveBeenCalled();
    expect(flexClick).not.toHaveBeenCalled();
  });

  it('slots Tappable directly and disables a polymorphic link', () => {
    const onClick = vi.fn();
    const onChildClick = vi.fn();
    render(
      <Tappable asChild disabled onClick={onClick}>
        <a href="/disabled" onClick={onChildClick}>
          Disabled link
        </a>
      </Tappable>,
    );
    const link = screen.getByRole('link', { name: 'Disabled link' });
    expect(link.querySelector('[data-sambl-tappable-slot]')).toBeNull();
    expect(link.getAttribute('aria-disabled')).toBe('true');
    expect(fireEvent.click(link)).toBe(false);
    expect(onClick).not.toHaveBeenCalled();
    expect(onChildClick).not.toHaveBeenCalled();
  });

  it('does not toggle a disabled slotted item', () => {
    const change = vi.fn();
    render(
      <Chips.Root onValueChange={change}>
        <Chips.Item value="one" asChild disabled>
          <button type="button">Unavailable</button>
        </Chips.Item>
      </Chips.Root>,
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Unavailable' }));
    expect(change).not.toHaveBeenCalled();
  });
  it('renders a flat anchor with a forwarded ref and only the supplied children', () => {
    const ref = createRef<HTMLAnchorElement>();
    renderWithDesign(
      <Link href="/docs" ref={ref}>
        Documentation
      </Link>,
    );
    const anchor = screen.getByRole('link', { name: 'Documentation' });
    expect(ref.current).toBe(anchor);
    expect(anchor.getAttribute('href')).toBe('/docs');
    expect(anchor.children).toHaveLength(0);
    for (const part of ['Root', 'Icon', 'Underline', 'FocusRing']) {
      expect(Link).not.toHaveProperty(part);
    }
  });

  it('slots a Link and input addon without injecting their default parts', () => {
    renderWithDesign(
      <>
        <Link asChild>
          <a href="#linked" data-testid="slotted-link">
            Linked project
          </a>
        </Link>
        <Input.Root size="500" aria-label="Amount">
          <Input.AddonStart asChild>
            <span data-testid="slotted-addon">Addon</span>
          </Input.AddonStart>
        </Input.Root>
      </>,
    );
    const link = screen.getByTestId('slotted-link');
    const addon = screen.getByTestId('slotted-addon');
    expect(link.className).toContain('link__root');
    expect(link.querySelector('.link__focus-ring')).toBeNull();
    expect(addon.className).toContain('input__addon');
    expect(addon.className).toContain('--size_500');
    expect(addon.getAttribute('data-sambl-addon')).toBe('start');
    expect(addon.querySelector('[data-sambl-addon-plus]')).toBeNull();
  });

  it('slots each Tabs.Trigger as a single trigger element', () => {
    renderWithDesign(
      <Tabs.Root defaultValue="first">
        <Tabs.List>
          <Tabs.Trigger value="first" asChild>
            <button type="button" data-testid="tabs-trigger">
              First
            </button>
          </Tabs.Trigger>
          <Tabs.Trigger value="second" asChild>
            <button type="button" data-testid="tab-root">
              Second
            </button>
          </Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>,
    );
    for (const id of ['tabs-trigger', 'tab-root']) {
      const trigger = screen.getByTestId(id);
      expect(trigger.getAttribute('role')).toBe('tab');
      expect(trigger.className).toContain('tab__root');
      expect(trigger.querySelector('.tab__focus-ring')).toBeNull();
      expect(trigger.querySelector('.tab__indicator')).toBeNull();
    }
  });

  it('slots a segmented item control without injecting its focus ring', () => {
    renderWithDesign(
      <SegmentedControl.Root defaultValue="first">
        <SegmentedControl.Item value="first">
          <SegmentedControl.Item.Control asChild>
            <button type="button" data-testid="segment-control">
              Segment
            </button>
          </SegmentedControl.Item.Control>
        </SegmentedControl.Item>
      </SegmentedControl.Root>,
    );
    const control = screen.getByTestId('segment-control');
    expect(control.className).toContain('segment__control');
    expect(control.querySelector('.segment__focus-ring')).toBeNull();
  });

  it('keeps other composed DOM roots to one slotted child', () => {
    render(
      <>
        <Shape.Root asChild>
          <span data-testid="shape-child">Shape</span>
        </Shape.Root>
        <Chips.Root asChild>
          <div data-testid="chips-child">Chips</div>
        </Chips.Root>
        <Field.Root>
          <Field.Control>
            <Input.Root aria-label="Search" />
          </Field.Control>
        </Field.Root>
      </>,
    );
    expect(screen.getByTestId('shape-child').querySelector('[data-sambl-shape-vector]')).toBeNull();
    expect(screen.getByTestId('chips-child').querySelector('.chips__items')).toBeNull();
    expect(
      screen
        .getByRole('textbox', { name: 'Search' })
        .parentElement?.querySelector('[data-sambl-input-loader]'),
    ).toBeNull();
  });

  it('slots a Chips item without an extra content or focus ring node', () => {
    renderWithDesign(
      <Chips.Root defaultValue={[]}>
        <Chips.Item value="one" asChild>
          <button type="button" data-testid="chip-item">
            One
          </button>
        </Chips.Item>
      </Chips.Root>,
    );
    const item = screen.getByTestId('chip-item');
    expect(item.className).toContain('chip__root');
    expect(item.querySelector('.chip__content')).toBeNull();
    expect(item.querySelector('.chip__focus-ring')).toBeNull();
  });
});
