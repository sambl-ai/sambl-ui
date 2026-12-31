// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { SamblProvider, type SamblSystem } from '../../../system';
import { Cell } from '../cell';

afterEach(cleanup);

it('combines parent addon overrides with the child recipe on a slotted element', () => {
  const ref = createRef<HTMLButtonElement>();
  const onClick = vi.fn();
  const system: SamblSystem = {
    recipes: {
      'shared-cell': Object.assign(
        ({ size }: Record<string, string | undefined> = {}) => ({
          root: 'cell-root',
          addon: size === 'lg' ? 'cell-addon-lg' : 'cell-addon-md',
        }),
        { variantKeys: ['size'] },
      ),
      'shared-cell-addon': Object.assign(() => ({ root: 'addon-base' }), { variantKeys: [] }),
    },
  };
  render(
    <SamblProvider system={system}>
      <style>{'.addon-base{display:flex;gap:4px}.cell-addon-lg{gap:24px}'}</style>
      <Cell.Root size="lg">
        <Cell.Addon as="button" asChild ref={ref} onClick={onClick}>
          <button type="button">Addon action</button>
        </Cell.Addon>
      </Cell.Root>
    </SamblProvider>,
  );
  const addon = screen.getByRole('button', { name: 'Addon action' });
  expect(getComputedStyle(addon).display).toBe('flex');
  expect(getComputedStyle(addon).gap).toBe('24px');
  expect(ref.current).toBe(addon);
  fireEvent.click(addon);
  expect(onClick).toHaveBeenCalledOnce();
});
