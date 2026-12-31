// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, expect, it } from 'vitest';
import { SamblProvider, type SamblSystem } from '../../../system';
import { SegmentedControl } from '../segmented-control';

afterEach(cleanup);

it('keeps parent item overrides, inherited size, and the native input on a slotted item', () => {
  const ref = createRef<HTMLLabelElement>();
  const system: SamblSystem = {
    recipes: {
      'segmented-control': Object.assign(
        ({ size }: Record<string, string | undefined> = {}) => ({
          root: 'group-root',
          item: size === '400' ? 'group-item-400' : '',
        }),
        { variantKeys: ['size'] },
      ),
      segment: Object.assign(
        ({ size }: Record<string, string | undefined> = {}) => ({
          root: `segment-${size}`,
        }),
        { variantKeys: ['size'] },
      ),
    },
  };
  render(
    <SamblProvider system={system}>
      <style>{'.segment-400{display:flex;padding:4px}.group-item-400{padding:12px}'}</style>
      <SegmentedControl.Root size="400" name="view" defaultValue="list">
        <SegmentedControl.Item value="list" asChild ref={ref}>
          {/* biome-ignore lint/a11y/noLabelWithoutControl: Item inserts its native input inside the slotted label. */}
          <label data-testid="item">
            <SegmentedControl.Item.Label>List</SegmentedControl.Item.Label>
          </label>
        </SegmentedControl.Item>
      </SegmentedControl.Root>
    </SamblProvider>,
  );
  const item = screen.getByTestId('item');
  expect(getComputedStyle(item).display).toBe('flex');
  expect(getComputedStyle(item).padding).toBe('12px');
  expect(ref.current).toBe(item);
  const input = screen.getByRole('radio', { name: 'List' });
  expect(item.querySelectorAll('input')).toHaveLength(1);
  expect((input as HTMLInputElement).checked).toBe(true);
  expect(input.getAttribute('name')).toBe('view');
});
