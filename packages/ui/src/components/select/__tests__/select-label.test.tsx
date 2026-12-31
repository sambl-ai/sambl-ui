// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createListCollection, Select } from '..';

afterEach(cleanup);

it('uses the visible trigger for label activation and the native select for form data', async () => {
  const onNativeClick = vi.fn();
  const onTriggerClick = vi.fn();
  const collection = createListCollection({ items: ['Design', 'Engineering'] });
  render(
    <form data-testid="form">
      <Select.Root
        name="team"
        collection={collection}
        ids={{ trigger: 'team-button' }}
        defaultValue={['Design']}
      >
        <Select.Label>Choose a team</Select.Label>
        <Select.Trigger onClick={onTriggerClick}>
          <Select.ValueText />
        </Select.Trigger>
        <Select.HiddenSelect onClick={onNativeClick} />
      </Select.Root>
    </form>,
  );
  const form = screen.getByTestId('form') as HTMLFormElement;
  const trigger = screen.getByRole('combobox', { name: 'Choose a team' });
  const label = screen.getByText('Choose a team');
  expect(label.getAttribute('for')).toBe('team-button');
  fireEvent.click(label);
  expect(onTriggerClick).toHaveBeenCalledOnce();
  expect(onNativeClick).not.toHaveBeenCalled();
  await waitFor(() => expect(trigger.getAttribute('aria-expanded')).toBe('true'));
  expect(new FormData(form).get('team')).toBe('Design');
  fireEvent.change(form.elements.namedItem('team') as HTMLSelectElement, {
    target: { value: 'Engineering' },
  });
  await waitFor(() => expect(trigger.textContent).toBe('Engineering'));
  expect(new FormData(form).get('team')).toBe('Engineering');
});
