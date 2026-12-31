// @vitest-environment jsdom

import { createListCollection } from '@ark-ui/react/collection';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Button, Checkbox, Field, Input, Loader, Radio, Select, Switch } from '../../index';
import { renderWithDesign } from '../../system/__tests__/test-design-provider';

afterEach(cleanup);

it('keeps the input editor inside its styled root alongside custom children', () => {
  const { container } = renderWithDesign(
    <>
      <Input.Root aria-label="Custom input" />
      <Loader.Root>
        <Loader.Indicator asChild>
          <svg data-testid="custom-loader-indicator" aria-hidden="true" />
        </Loader.Indicator>
      </Loader.Root>
      <Checkbox.Root checked aria-label="Custom checkbox">
        <Checkbox.Control asChild>
          <span data-testid="custom-checkbox-control">
            <Checkbox.Indicator />
          </span>
        </Checkbox.Control>
      </Checkbox.Root>
      <Radio.Root value="choice">
        <Radio.Item value="choice" aria-label="Custom radio">
          <Radio.ItemControl asChild>
            <span data-testid="custom-radio-control">
              <Radio.Indicator />
            </span>
          </Radio.ItemControl>
        </Radio.Item>
      </Radio.Root>
      <Button.Root>
        <Button.Label asChild>
          <strong data-testid="button-label">Label</strong>
        </Button.Label>
      </Button.Root>
    </>,
  );

  expect(
    screen
      .getByRole('textbox', { name: 'Custom input' })
      .parentElement?.classList.contains('input__root'),
  ).toBe(true);
  expect(
    screen.getByTestId('custom-loader-indicator').classList.contains('loader__indicator'),
  ).toBe(true);
  expect(screen.getByTestId('custom-checkbox-control').classList.contains('checkbox__root')).toBe(
    true,
  );
  expect(screen.getByTestId('custom-radio-control').classList.contains('radio__root')).toBe(true);
  expect(container.querySelector('.checkbox__focus-ring')).toBeNull();
  expect(container.querySelector('.radio__focus-ring')).toBeNull();
  expect(screen.getByTestId('button-label').classList.contains('button__label')).toBe(true);
  const label = screen.getByTestId('button-label');
  expect(label.classList.contains('button__content')).toBe(false);
  expect(label.parentElement?.classList.contains('button__content')).toBe(true);
  expect(label.closest('button')?.querySelectorAll('.button__content')).toHaveLength(1);
  expect(container.querySelector('[data-sambl-button-label]')).toBe(
    screen.getByTestId('button-label'),
  );
});

it('does not inject default adornments around custom switch, password, and select children', () => {
  const collection = createListCollection({ items: [{ label: 'One', value: 'one' }] });
  const { container } = renderWithDesign(
    <>
      <Switch.Root>
        <Switch.Control asChild>
          <span data-testid="switch-control">
            <Switch.Thumb />
          </span>
        </Switch.Control>
        <Switch.HiddenInput aria-label="Custom switch" />
      </Switch.Root>
      <Field.Root>
        <Field.Control>
          <Input.Root type="password" aria-label="Custom password" />
        </Field.Control>
      </Field.Root>
      <Select.Root collection={collection} open>
        <Select.Positioner>
          <Select.Content>
            <Select.Item item={collection.items[0]} asChild>
              <div data-testid="select-item">
                <Select.ItemText>One</Select.ItemText>
              </div>
            </Select.Item>
          </Select.Content>
        </Select.Positioner>
      </Select.Root>
    </>,
  );

  expect(screen.getByTestId('switch-control').classList.contains('switch__root')).toBe(true);
  expect(screen.getByRole('switch', { name: 'Custom switch' })).toBeTruthy();
  expect(screen.getByLabelText('Custom password').getAttribute('type')).toBe('password');
  expect(
    screen.getByLabelText('Custom password').parentElement?.classList.contains('input__root'),
  ).toBe(true);
  expect(screen.getByTestId('select-item').getAttribute('data-value')).toBe('one');
  expect(container.querySelector('.switch__focus-ring')).toBeNull();
  expect(container.querySelector('.input__icon')).toBeNull();
  expect(container.querySelector('[data-testid="select-item"] .cell__root')).toBeNull();
});
