// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { Radio } from '../../radio';
import { SegmentedControl } from '../../segmented-control';
import { Checkbox } from '../checkbox';

afterEach(cleanup);

it('creates native inputs internally, submits selection values, and resets the form', async () => {
  render(
    <form data-testid="form">
      <Checkbox.Root name="accept" value="yes" defaultChecked>
        <Checkbox.Control />
        <span>Accept</span>
      </Checkbox.Root>
      <Radio.Root name="delivery" defaultValue="standard">
        <Radio.Item value="standard">
          <Radio.ItemControl />
          <span>Standard</span>
        </Radio.Item>
        <Radio.Item value="express">
          <Radio.ItemControl />
          <span>Express</span>
        </Radio.Item>
      </Radio.Root>
      <SegmentedControl.Root name="view" defaultValue="list">
        <SegmentedControl.Item value="list">
          <SegmentedControl.Item.Label>List</SegmentedControl.Item.Label>
        </SegmentedControl.Item>
        <SegmentedControl.Item value="grid">
          <SegmentedControl.Item.Label>Grid</SegmentedControl.Item.Label>
        </SegmentedControl.Item>
      </SegmentedControl.Root>
    </form>,
  );
  const form = screen.getByTestId('form') as HTMLFormElement;
  expect(form.querySelectorAll('input')).toHaveLength(5);
  expect(Object.fromEntries(new FormData(form))).toEqual({
    accept: 'yes',
    delivery: 'standard',
    view: 'list',
  });
  fireEvent.click(screen.getByText('Accept'));
  fireEvent.click(screen.getByText('Express'));
  fireEvent.click(screen.getByLabelText('Grid'));
  await waitFor(() =>
    expect(Object.fromEntries(new FormData(form))).toEqual({ delivery: 'express', view: 'grid' }),
  );
  form.reset();
  await waitFor(() =>
    expect(Object.fromEntries(new FormData(form))).toEqual({
      accept: 'yes',
      delivery: 'standard',
      view: 'list',
    }),
  );
  expect('HiddenInput' in Checkbox).toBe(false);
  expect('ItemHiddenInput' in Radio).toBe(false);
  expect('HiddenInput' in SegmentedControl.Item).toBe(false);
});

it('keeps slotted labels, refs, and events while adding one accessible input inside each child', async () => {
  const checkboxRef = createRef<HTMLLabelElement>();
  const radioRef = createRef<HTMLLabelElement>();
  const segmentRef = createRef<HTMLLabelElement>();
  const onClick = vi.fn();
  render(
    <>
      <Checkbox.Root asChild ref={checkboxRef} onClick={onClick} aria-label="Custom checkbox">
        {/* biome-ignore lint/a11y/noLabelWithoutControl: Checkbox inserts its native input inside the slotted label. */}
        <label data-testid="checkbox">
          <Checkbox.Control />
        </label>
      </Checkbox.Root>
      <Radio.Root>
        <Radio.Item value="one" asChild ref={radioRef} aria-label="Custom radio">
          {/* biome-ignore lint/a11y/noLabelWithoutControl: Radio inserts its native input inside the slotted label. */}
          <label data-testid="radio">
            <Radio.ItemControl />
          </label>
        </Radio.Item>
      </Radio.Root>
      <SegmentedControl.Root>
        <SegmentedControl.Item value="one" asChild ref={segmentRef} aria-label="Custom segment">
          {/* biome-ignore lint/a11y/noLabelWithoutControl: SegmentedControl inserts its native input inside the slotted label. */}
          <label data-testid="segment">
            <SegmentedControl.Item.Control />
          </label>
        </SegmentedControl.Item>
      </SegmentedControl.Root>
    </>,
  );
  for (const [id, ref] of [
    ['checkbox', checkboxRef],
    ['radio', radioRef],
    ['segment', segmentRef],
  ] as const) {
    expect(ref.current).toBe(screen.getByTestId(id));
    expect(ref.current?.querySelectorAll('input')).toHaveLength(1);
  }
  fireEvent.click(screen.getByRole('checkbox', { name: 'Custom checkbox' }));
  await waitFor(() =>
    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(true),
  );
  expect(onClick).toHaveBeenCalledOnce();
  expect(screen.getByRole('radio', { name: 'Custom radio' })).toBeTruthy();
  expect(screen.getByRole('radio', { name: 'Custom segment' })).toBeTruthy();
});

it('forwards external accessible labels and descriptions to the internal input', () => {
  render(
    <>
      <span id="terms-label">Terms and conditions</span>
      <span id="terms-description">Required to continue</span>
      <Checkbox.Root aria-labelledby="terms-label" aria-describedby="terms-description">
        <Checkbox.Control />
      </Checkbox.Root>
    </>,
  );
  const input = screen.getByRole('checkbox', { name: 'Terms and conditions' });
  expect(input.getAttribute('aria-describedby')).toBe('terms-description');
});
