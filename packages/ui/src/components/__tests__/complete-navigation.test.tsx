// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  renderWithDesign as render,
  renderWithDesign,
} from '../../system/__tests__/test-design-provider';
import { Accordion } from '../accordion';

import { Breadcrumbs } from '../breadcrumbs';
import { Cell } from '../cell';
import { NavBar } from '../nav-bar';
import { createListCollection, Select } from '../select';
import { TabBar } from '../tab-bar';

afterEach(cleanup);

describe('Figma navigation compounds', () => {
  it('keeps the center typography choice separate from native attributes and forwards its ref', () => {
    const ref = createRef<HTMLHeadingElement>();
    render(
      <NavBar.Root>
        <NavBar.Center asChild variant="prominent" ref={ref} style={{ opacity: 0.8 }}>
          <h1>Prominent title</h1>
        </NavBar.Center>
      </NavBar.Root>,
    );
    const title = screen.getByRole('heading', { name: 'Prominent title' });
    expect(ref.current).toBe(title);
    expect(title.getAttribute('data-variant')).toBe('prominent');
    expect(title.getAttribute('variant')).toBeNull();
    expect(title.style.opacity).toBe('0.8');
  });

  it('exposes the named navigation, breadcrumb, and addon recipe parts', () => {
    renderWithDesign(
      <>
        <NavBar.Root aria-label="Account navigation">
          <NavBar.Start>
            <button type="button">Back</button>
          </NavBar.Start>
          <NavBar.Center>
            <strong>Account</strong>
          </NavBar.Center>
          <NavBar.End>
            <button type="button">Options</button>
          </NavBar.End>
        </NavBar.Root>
        <Breadcrumbs.Item>
          <Breadcrumbs.Link href="#account">Account</Breadcrumbs.Link>
          <Breadcrumbs.ItemSeparator aria-hidden="true">/</Breadcrumbs.ItemSeparator>
        </Breadcrumbs.Item>
        <Cell.Root size="lg">
          <Cell.Addon>+</Cell.Addon>
        </Cell.Root>
      </>,
    );
    const navigation = screen.getByRole('navigation', { name: 'Account navigation' });
    expect(
      navigation.querySelectorAll('.nav-bar__start, .nav-bar__center, .nav-bar__end'),
    ).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Back' }).closest('.nav-bar__start')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Options' }).closest('.nav-bar__end')).not.toBeNull();
    expect(within(navigation).getByText('Account').closest('.nav-bar__center')).not.toBeNull();
    expect(screen.getByText('/').closest('[data-sambl-root="breadcrumb"]')).not.toBeNull();
    expect(screen.getByText('+').closest('.shared-cell-addon__root')).not.toBeNull();
  });

  it('marks the active destination without Figma service indicators', () => {
    render(
      <TabBar.Root aria-label="Destinations">
        <TabBar.Item href="#home" selected>
          <TabBar.ItemContent>Home</TabBar.ItemContent>
        </TabBar.Item>
        <TabBar.Item href="#settings">
          <TabBar.ItemContent>Settings</TabBar.ItemContent>
        </TabBar.Item>
      </TabBar.Root>,
    );
    expect(screen.getByRole('link', { name: 'Home' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Settings' }).getAttribute('aria-current')).toBeNull();
    expect(document.querySelectorAll('[data-sambl-home-indicator]')).toHaveLength(0);
  });

  it('uses Ark accordion semantics with a separate visual button part', () => {
    render(
      <Accordion.Root defaultValue={['details']}>
        <Accordion.Item value="details">
          <Accordion.ItemTrigger>
            Details
            <Accordion.ItemIndicator>
              <Accordion.IndicatorButton>
                <Accordion.IndicatorIcon>⌄</Accordion.IndicatorIcon>
              </Accordion.IndicatorButton>
            </Accordion.ItemIndicator>
          </Accordion.ItemTrigger>
          <Accordion.ItemContent>Hidden details</Accordion.ItemContent>
        </Accordion.Item>
      </Accordion.Root>,
    );
    const trigger = screen.getByRole('button', { name: 'Details' });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(trigger.querySelectorAll('button')).toHaveLength(0);
    expect(screen.getByText('Hidden details')).not.toBeNull();
  });

  it('announces a loading select option without losing its item value', () => {
    const collection = createListCollection({ items: [{ label: 'Option', value: 'one' }] });
    render(
      <Select.Root collection={collection} open>
        <Select.Control>
          <Select.Trigger aria-label="Options" />
        </Select.Control>
        <Select.Positioner>
          <Select.Content>
            <Select.Item item={collection.items[0]} loading>
              <Select.ItemText>Option</Select.ItemText>
            </Select.Item>
          </Select.Content>
        </Select.Positioner>
      </Select.Root>,
    );
    expect(screen.getByRole('option', { name: 'Option' }).getAttribute('aria-busy')).toBe('true');
  });
});
