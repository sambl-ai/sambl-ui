// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Chips } from '../chips';

afterEach(cleanup);

describe('Chips.Items', () => {
  it('keeps the explicit Items slot and Ark selection behavior', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <Chips.Root layout="single-row" defaultValue={['first']} onValueChange={onValueChange}>
        <Chips.Items>
          <Chips.Item value="first">First</Chips.Item>
          <Chips.Item value="second">Second</Chips.Item>
        </Chips.Items>
      </Chips.Root>,
    );
    expect(container.querySelectorAll('[data-sambl-root="chips"] > div')).toHaveLength(1);
    expect(container.querySelector('[data-sambl-root="chips"]')?.getAttribute('data-layout')).toBe(
      'single-row',
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Second' }));
    await waitFor(() =>
      expect(onValueChange).toHaveBeenCalledWith(expect.objectContaining({ value: ['second'] })),
    );
  });

  it('wraps direct items for existing callers', () => {
    const { container } = render(
      <Chips.Root>
        <Chips.Item value="first">First</Chips.Item>
      </Chips.Root>,
    );
    expect(container.querySelectorAll('[data-sambl-root="chips"] > div')).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'First' })).not.toBeNull();
  });
});

it('takes externally controlled values, respects group disable and restores item overrides', async () => {
  const update = vi.fn();
  const view = (disabled: boolean, value: string[]) => (
    <Chips.Root disabled={disabled} value={value} multiple onValueChange={update}>
      <Chips.Item value="first" disabled={false}>
        First
      </Chips.Item>
      <Chips.Item value="second" disabled>
        Second
      </Chips.Item>
    </Chips.Root>
  );
  const { rerender } = render(view(true, ['first']));
  const first = screen.getByRole('button', { name: 'First' });
  expect(first.hasAttribute('disabled')).toBe(true);
  fireEvent.click(first);
  expect(update).not.toHaveBeenCalled();
  rerender(view(false, ['second']));
  expect(first.getAttribute('aria-pressed')).toBe('false');
  expect(screen.getByRole('button', { name: 'Second' }).hasAttribute('disabled')).toBe(true);
  fireEvent.click(first);
  await waitFor(() => expect(update).toHaveBeenCalledWith({ value: ['second', 'first'] }));
  expect(first.getAttribute('aria-pressed')).toBe('false');
});
