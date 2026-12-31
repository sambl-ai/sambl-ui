// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { renderWithDesign as render } from '../../../system/__tests__/test-design-provider';
import { createToaster, NotificationProvider } from '../../notification-provider';
import { Toast } from '..';

afterEach(cleanup);

it('announces Label and adds a private end spacer only when the toast has an Icon', async () => {
  const toaster = createToaster({ placement: 'top-start' });
  const example = (icon: boolean) => (
    <NotificationProvider toaster={toaster}>
      {(item) => (
        <Toast.Root>
          {icon && (
            <Toast.Icon aria-hidden="true">
              <svg viewBox="0 0 16 16" />
            </Toast.Icon>
          )}
          <Toast.Label>{item.title}</Toast.Label>
        </Toast.Root>
      )}
    </NotificationProvider>
  );
  const { rerender } = render(example(false));
  act(() => {
    toaster.create({ title: 'Settings saved' });
  });
  const status = await screen.findByRole('status', { name: 'Settings saved' });
  expect(status.querySelector('.toast__label')?.id).toBe(status.getAttribute('aria-labelledby'));
  expect(status.querySelector('.toast__compensation')).toBeNull();
  expect(status.querySelector('svg, button')).toBeNull();
  rerender(example(true));
  expect(status.querySelector('svg.toast__icon')?.getAttribute('aria-hidden')).toBe('true');
  const spacer = status.querySelector('.toast__label + .toast__compensation');
  expect(spacer?.getAttribute('aria-hidden')).toBe('true');
  expect(spacer?.getAttribute('data-sambl-compensation')).toBe('end');
  rerender(example(false));
  expect(status.querySelector('.toast__compensation')).toBeNull();
  act(() => toaster.dismiss());
});
