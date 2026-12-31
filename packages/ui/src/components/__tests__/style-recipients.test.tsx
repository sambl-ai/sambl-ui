// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { defaultSystem } from '../../generated/system';
import { renderWithDesign } from '../../system/__tests__/test-design-provider';
import * as UI from '..';
import { probe, recipients } from './style-recipient-fixtures';

afterEach(cleanup);

const presetClass = defaultSystem.typography?.[probe.preset];
const notifications = { Toast: UI.Toast.Root, Snackbar: UI.Snackbar.Root };
const headless = {
  Dropdown: (
    <UI.Dropdown.Root {...probe}>
      <UI.Dropdown.Trigger>Open</UI.Dropdown.Trigger>
    </UI.Dropdown.Root>
  ),
  Fullscreen: (
    <UI.Fullscreen.Root {...probe}>
      <UI.Fullscreen.Trigger>Open</UI.Fullscreen.Trigger>
    </UI.Fullscreen.Root>
  ),
  Modal: (
    <UI.Modal.Root {...probe}>
      <UI.Modal.Trigger>Open</UI.Modal.Trigger>
    </UI.Modal.Root>
  ),
  Popup: (
    <UI.Popup.Root {...probe}>
      <UI.Popup.Trigger>Open</UI.Popup.Trigger>
    </UI.Popup.Root>
  ),
  Tooltip: (
    <UI.Tooltip.Root {...probe}>
      <UI.Tooltip.Trigger>Open</UI.Tooltip.Trigger>
    </UI.Tooltip.Root>
  ),
};

it('covers the public component families including standalone primitives', () => {
  const covered = new Set([
    ...Object.keys(recipients).map((key) => key.split('.')[0]),
    ...Object.keys(notifications),
    'NotificationProvider',
  ]);
  expect(covered).toEqual(new Set(Object.keys(UI).filter((name) => /^[A-Z]/.test(name))));
});

const dimensions = {
  width: '37px',
  height: '37px',
  'min-width': '23px',
  'min-height': '23px',
  'max-width': '59px',
  'max-height': '59px',
};

function assertRecipients(target?: Element) {
  if (!presetClass) throw new Error(`Unknown preset ${probe.preset}`);
  const expected = target ? [target] : [];
  expect([...document.getElementsByClassName(presetClass)]).toEqual(expected);

  // Check each axis independently, including accidental forwarding to descendants or portals.
  const measured = [...document.body.querySelectorAll('*')].map((node) => ({
    node,
    style: getComputedStyle(node),
  }));
  for (const [property, value] of Object.entries(dimensions)) {
    const matches = measured.filter(({ style }) => style.getPropertyValue(property) === value);
    expect(
      matches.map(({ node }) => node),
      property,
    ).toEqual(expected);
  }
  for (const name of Object.keys(probe)) {
    expect(document.querySelector(`[${name}], [${name.toLowerCase()}]`), name).toBeNull();
  }
}

it.each(Object.entries(recipients))('routes shared styles to %s', (_, { selector, element }) => {
  const { container, baseElement } = renderWithDesign(element);
  // Portals render their content next to the mount container.
  const target = container.querySelector(selector) ?? baseElement.querySelector(selector);
  if (!target) throw new Error(`Missing ${selector}`);
  assertRecipients(target);
});

it.each(Object.entries(headless))('keeps %s.Root style props off the trigger', (_, element) => {
  const { container } = renderWithDesign(element);
  expect(container.firstElementChild).toBe(screen.getByRole('button'));
  assertRecipients();
});

it('routes shared styles to NotificationProvider', () => {
  const toaster = UI.createToaster({ placement: 'top-start' });
  renderWithDesign(
    <UI.NotificationProvider {...probe} toaster={toaster}>
      {() => null}
    </UI.NotificationProvider>,
  );
  const group = document.querySelector('[data-scope="toast"][data-part="group"]');
  if (!group) throw new Error('Missing notification group');
  assertRecipients(group);
});

it.each(Object.entries(notifications))(
  'routes shared styles to %s.Root inside a notification group',
  async (_, Root) => {
    const toaster = UI.createToaster({ placement: 'top-start' });
    renderWithDesign(
      <UI.NotificationProvider toaster={toaster}>
        {(item) => <Root {...probe}>{item.title}</Root>}
      </UI.NotificationProvider>,
    );
    act(() => {
      toaster.create({ title: 'Saved' });
    });
    const target = await screen.findByText('Saved');
    expect(target.matches('[data-scope="toast"][data-part="root"]')).toBe(true);
    assertRecipients(target);
    act(() => toaster.dismiss());
  },
);
