// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { InlineInput } from '../inline-input';

afterEach(cleanup);

it('places an Intl currency symbol in the sole prefix by default', () => {
  render(
    <InlineInput.Root
      aria-label="Budget"
      mask={{ style: 'currency', currency: 'EUR', currencyDisplay: 'code' }}
      defaultValue={2}
    >
      <InlineInput.AddonStart>{({ intlUnit }) => intlUnit}</InlineInput.AddonStart>
    </InlineInput.Root>,
  );
  expect(document.querySelector('[data-sambl-inline-prefix]')?.textContent).toBe('EUR');
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Budget' }).value).toBe('2.00');
});

it('prefers a sole callback prefix over a static postfix in auto placement', () => {
  render(
    <InlineInput.Root aria-label="Mass" mask={{ style: 'unit', unit: 'kilogram' }} defaultValue={2}>
      <InlineInput.AddonStart>
        {({ intlUnit }) => <button type="button">{intlUnit}</button>}
      </InlineInput.AddonStart>

      <InlineInput.AddonEnd>total</InlineInput.AddonEnd>
    </InlineInput.Root>,
  );
  expect(screen.getByRole('button').textContent).toBe('kg');
  expect(document.querySelector('[data-sambl-inline-postfix]')?.textContent).toBe('total');
});

it('passes the unit to both callbacks in inline placement', () => {
  render(
    <InlineInput.Root
      aria-label="Mass"
      mask={{ style: 'unit', unit: 'kilogram' }}
      symbolPlacement="inline"
      defaultValue={2}
    >
      <InlineInput.AddonStart>
        {({ intlUnit }) => <span data-testid="prefix">{intlUnit}</span>}
      </InlineInput.AddonStart>

      <InlineInput.AddonEnd>
        {({ intlUnit }) => <span data-testid="postfix">{intlUnit}</span>}
      </InlineInput.AddonEnd>
    </InlineInput.Root>,
  );
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Mass' }).value).toContain('kg');
  expect(screen.getByTestId('prefix').textContent).toBe('kg');
  expect(screen.getByTestId('postfix').textContent).toBe('kg');
});

it('shares the resolved position so custom slots can show the unit just once', () => {
  const content =
    (side: 'start' | 'end') =>
    ({ intlUnit, symbolPlacement }: { intlUnit: string; symbolPlacement: string }) =>
      symbolPlacement === side ? intlUnit : null;
  const view = (placement?: 'start' | 'end') => (
    <InlineInput.Root
      aria-label="Weight"
      mask={{ style: 'unit', unit: 'kilogram' }}
      symbolPlacement={placement}
    >
      <InlineInput.AddonStart>{content('start')}</InlineInput.AddonStart>

      <InlineInput.AddonEnd>{content('end')}</InlineInput.AddonEnd>
    </InlineInput.Root>
  );
  const { container, rerender } = render(view());
  expect(container.querySelector('[data-sambl-inline-postfix]')?.textContent).toBe('kg');
  expect(container.textContent).toBe('kg');
  expect(container.querySelector('[data-sambl-inline-prefix]')).toBeNull();
  rerender(view('start'));
  expect(container.querySelector('[data-sambl-inline-postfix]')).toBeNull();
  expect(container.querySelector('[data-sambl-inline-prefix]')?.textContent).toBe('kg');
  expect(container.textContent).toBe('kg');
});
