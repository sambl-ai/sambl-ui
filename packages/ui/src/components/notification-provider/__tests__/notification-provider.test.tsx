// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SamblProvider, Snackbar, Toast } from '../../../index';
import type { RecipeFunction, SamblSystem } from '../../../system/system.types';
import { createToaster, NotificationProvider } from '../notification-provider';

afterEach(cleanup);

const notificationRecipe = Object.assign(
  () => ({ root: 'provider-root', notifications: 'provider-notifications' }),
  { variantKeys: [] },
) satisfies RecipeFunction;

const system: SamblSystem = { recipes: { 'notification-provider': notificationRecipe } };

describe('NotificationProvider', () => {
  it('uses both recipe slots on Ark group without changing its placement or custom controls', () => {
    const toaster = createToaster({ placement: 'top-start', gap: 24, offsets: '32px' });
    const { container } = render(
      <SamblProvider system={system}>
        <NotificationProvider toaster={toaster}>{() => null}</NotificationProvider>
      </SamblProvider>,
    );
    const group = container.querySelector('[data-sambl-root="notification-provider"]');
    expect(group).toBeInstanceOf(HTMLElement);
    expect(group?.classList.contains('provider-root')).toBe(true);
    expect(group?.classList.contains('provider-notifications')).toBe(true);
    expect(group?.getAttribute('data-placement')).toBe('top-start');
    expect((group as HTMLElement).style.gap).toBe('24px');
    expect(toaster.attrs.offsets).toBe('32px');
    expect(container.querySelectorAll('[data-scope="toast"][data-part="group"]')).toHaveLength(1);
  });
});

it.each([Toast.Root, Snackbar.Root])(
  'renders only the notification content supplied by the caller',
  async (Root) => {
    const toaster = createToaster({ placement: 'bottom-start' });
    const { container } = render(
      <NotificationProvider toaster={toaster}>
        {(item) => (
          <Root>
            <span>{item.title}</span>
          </Root>
        )}
      </NotificationProvider>,
    );
    act(() => {
      toaster.create({ title: 'Custom status' });
    });
    expect(await screen.findByText('Custom status')).toBeTruthy();
    expect(container.querySelector('svg, img, button')).toBeNull();
    expect(container.textContent).not.toMatch(/Your changes|Undo|Changes saved|Dismiss/);
    act(() => toaster.dismiss());
  },
);
