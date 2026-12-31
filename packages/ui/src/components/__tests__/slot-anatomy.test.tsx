// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithDesign } from '../../system/__tests__/test-design-provider';
import { Cell } from '../cell';
import { List } from '../list';
import { Tooltip } from '../tooltip';

afterEach(cleanup);

describe('compound slot anatomy', () => {
  it('accepts arbitrary tooltip content while keeping the compensation part', () => {
    renderWithDesign(
      <Tooltip.Panel role="note">
        <Tooltip.Text>
          <strong>Custom heading</strong> and detail
        </Tooltip.Text>
        <Tooltip.Compensation aria-hidden="true" />
      </Tooltip.Panel>,
    );
    const note = screen.getByRole('note');
    expect(screen.getByText('Custom heading').closest('.tooltip-content__content')).not.toBeNull();
    expect(note.querySelectorAll('.tooltip-content__content')).toHaveLength(1);
    expect(note.querySelector('.tooltip-content__compensation')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
  });

  it('uses the same addon slot for different caller-owned controls', () => {
    renderWithDesign(
      <Cell.Root size="lg">
        <Cell.Addon>
          <button type="button">Select</button>
        </Cell.Addon>
        <Cell.Content>Item</Cell.Content>
        <Cell.Addon>
          <svg role="img" aria-label="Next" />
          <output aria-label="Loading" />
        </Cell.Addon>
      </Cell.Root>,
    );
    expect(
      screen.getByRole('button', { name: 'Select' }).closest('.shared-cell-addon__root'),
    ).not.toBeNull();
    expect(
      screen.getByRole('img', { name: 'Next' }).closest('.shared-cell-addon__root'),
    ).not.toBeNull();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
  });

  it('keeps independent title and value layout regions without an extra content wrapper', () => {
    renderWithDesign(
      <ul>
        <List.Item>
          <List.Item.TitleContent>
            <span aria-hidden="true">★</span>
            <List.Item.Title>Item name</List.Item.Title>
          </List.Item.TitleContent>
          <List.Item.ValueContent>
            <List.Item.Value>42</List.Item.Value>
          </List.Item.ValueContent>
        </List.Item>
      </ul>,
    );
    const item = screen.getByRole('listitem');
    expect(item.children).toHaveLength(2);
    expect(screen.getByText('Item name').closest('.list-item__title-content')).not.toBeNull();
    expect(screen.getByText('42').closest('.list-item__value-content')).not.toBeNull();
  });
});
