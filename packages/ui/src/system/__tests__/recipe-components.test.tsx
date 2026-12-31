// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSystem } from '../../generated/system';
import {
  Button,
  Checkbox,
  Chips,
  createListCollection,
  createToaster,
  Field,
  Icon,
  Input,
  Loader,
  Markdown,
  NotificationProvider,
  Radio,
  SamblProvider,
  SegmentedControl,
  Select,
  Switch,
} from '../../index';
import type { RecipeFunction, SamblSystem } from '../system.types';
import { renderWithDesign } from './test-design-provider';

afterEach(cleanup);

const buttonRecipe = Object.assign(
  ({ size }: Record<string, string | undefined> = {}) => ({
    root: `button-${size ?? 'base'}`,
    content: 'button-content',
  }),
  { variantKeys: ['size'] },
) satisfies RecipeFunction;

const system: SamblSystem = {
  recipes: { button: buttonRecipe },
};

function recipe(slots: Record<string, string>): RecipeFunction {
  return Object.assign(() => slots, { variantKeys: [] });
}

describe('Sambl component recipes', () => {
  it('applies recipe classes to compound parts without leaking variants to DOM', () => {
    const onClick = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    render(
      <SamblProvider system={system}>
        <Button.Root size="400" ref={ref} onClick={onClick}>
          <Button.Label>Continue</Button.Label>
        </Button.Root>
      </SamblProvider>,
    );
    const button = screen.getByRole('button', { name: 'Continue' });
    expect(button.getAttribute('type')).toBe('button');
    expect(button.classList.contains('button-400')).toBe(true);
    expect(button.hasAttribute('size')).toBe(false);
    expect(button.querySelector('span')?.classList.contains('button-content')).toBe(true);
    expect(ref.current).toBe(button);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('keeps Ark controlled checkbox state and native hidden input', async () => {
    const onCheckedChange = vi.fn();
    render(
      <Checkbox.Root checked={false} onCheckedChange={onCheckedChange} name="terms" value="yes">
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        <span>Terms</span>
      </Checkbox.Root>,
    );
    expect((screen.getByRole('checkbox', { name: 'Terms' }) as HTMLInputElement).checked).toBe(
      false,
    );
    expect(document.querySelector('input[name="terms"]')).toBeInstanceOf(HTMLInputElement);
    fireEvent.click(screen.getByText('Terms'));
    await waitFor(() =>
      expect(onCheckedChange).toHaveBeenCalledWith(expect.objectContaining({ checked: true })),
    );
  });

  it('replaces button content while loading and prevents activation', () => {
    const onClick = vi.fn();
    render(
      <Button.Root loading loadingLabel="Saving" onClick={onClick}>
        <Button.Label>Save changes</Button.Label>
      </Button.Root>,
    );
    const button = screen.getByRole('button', { name: 'Saving' });
    expect(button.hasAttribute('disabled')).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByText('Save changes')).toBeNull();
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('anchors sibling loader parts to its styled root', () => {
    const { container } = renderWithDesign(
      <Loader.Root role="status" aria-label="Loading">
        <Loader.Track />
        <Loader.Indicator />
      </Loader.Root>,
    );
    expect(screen.getByRole('status', { name: 'Loading' }).className).toContain('loader__root');
    expect(container.querySelector('.loader__track')).toBeTruthy();
    expect(container.querySelector('.loader__indicator')).toBeTruthy();
  });

  it('selects semantic markdown recipes for heading and paragraph elements', () => {
    renderWithDesign(
      <Markdown.Root>
        <Markdown.Heading1>Overview</Markdown.Heading1>
        <Markdown.Paragraph>Details</Markdown.Paragraph>
      </Markdown.Root>,
    );
    expect(screen.getByRole('heading', { level: 1 }).className).toContain('markdown__root--tag_h1');
    expect(screen.getByText('Details').className).toContain('markdown__root--tag_paragraph');
  });

  it('notifies a controlled Chips owner once when reducing the selection to one', () => {
    const change = vi.fn();
    function Filter({ multiple }: { multiple: boolean }) {
      const [value, setValue] = useState(['books', 'music']);
      return (
        <Chips.Root
          multiple={multiple}
          value={value}
          onValueChange={(details) => {
            change(details.value);
            setValue(details.value);
          }}
        >
          <Chips.Item value="books">Books</Chips.Item>
          <Chips.Item value="music">Music</Chips.Item>
        </Chips.Root>
      );
    }
    const view = render(<Filter multiple />);
    view.rerender(<Filter multiple={false} />);
    expect(change).toHaveBeenCalledExactlyOnceWith(['books']);
    view.rerender(<Filter multiple />);
    expect(screen.getByRole('button', { name: 'Music' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
  });
  it('keeps controlled and uncontrolled group selection independent', async () => {
    const change = vi.fn();
    render(
      <>
        <Chips.Root value={['one']} onValueChange={change}>
          <Chips.Item value="one">One</Chips.Item>
          <Chips.Item value="two">Two</Chips.Item>
        </Chips.Root>
        <Chips.Root defaultValue={[]}>
          <Chips.Item value="three">Three</Chips.Item>
        </Chips.Root>
      </>,
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Two' }));
    await waitFor(() =>
      expect(change).toHaveBeenCalledWith(expect.objectContaining({ value: ['two'] })),
    );
    expect(screen.getByRole('radio', { name: 'One' }).getAttribute('aria-checked')).toBe('true');
    const three = screen.getByRole('radio', { name: 'Three' });
    fireEvent.click(three);
    await waitFor(() => expect(three.getAttribute('aria-checked')).toBe('true'));
  });
  it('keeps Ark radio group value controlled through its hidden inputs', async () => {
    const onValueChange = vi.fn();
    render(
      <Radio.Root value="first" onValueChange={onValueChange} name="choice">
        <Radio.Item value="first">
          <Radio.ItemControl />
          <span>First</span>
        </Radio.Item>
        <Radio.Item value="second">
          <Radio.ItemControl />
          <span>Second</span>
        </Radio.Item>
      </Radio.Root>,
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Second' }));
    await waitFor(() =>
      expect(onValueChange).toHaveBeenCalledWith(expect.objectContaining({ value: 'second' })),
    );
  });

  it('keeps Ark switch state controlled', async () => {
    const onCheckedChange = vi.fn();
    render(
      <Switch.Root checked={false} onCheckedChange={onCheckedChange} name="alerts">
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
        <Switch.Label>Alerts</Switch.Label>
        <Switch.HiddenInput />
      </Switch.Root>,
    );
    fireEvent.click(screen.getByRole('switch', { name: 'Alerts' }));
    await waitFor(() =>
      expect(onCheckedChange).toHaveBeenCalledWith(expect.objectContaining({ checked: true })),
    );
  });

  it('composes segmented-control and segment recipes around controlled Ark items', async () => {
    const onValueChange = vi.fn();
    const { container } = renderWithDesign(
      <SegmentedControl.Root value="first" onValueChange={onValueChange}>
        <SegmentedControl.Item value="first">
          <SegmentedControl.Item.Control />
          <SegmentedControl.Item.Label>First</SegmentedControl.Item.Label>
        </SegmentedControl.Item>
        <SegmentedControl.Item value="second">
          <SegmentedControl.Item.Control />
          <SegmentedControl.Item.Label>Second</SegmentedControl.Item.Label>
        </SegmentedControl.Item>
      </SegmentedControl.Root>,
    );
    expect(container.querySelector('.segmented-control__root')).toBeTruthy();
    expect(container.querySelectorAll('.segment__root')).toHaveLength(2);
    expect(screen.getByText('Second').className).toContain('segment__label');
    expect(
      screen.getByText('Second').closest('[data-sambl-root="segment"]')?.getAttribute('data-state'),
    ).toBe('unchecked');
    fireEvent.click(screen.getByText('Second'));
    await waitFor(() =>
      expect(onValueChange).toHaveBeenCalledWith(expect.objectContaining({ value: 'second' })),
    );
  });

  it('places custom recipe classes on Select items and the visible notification container', () => {
    const collection = createListCollection({
      items: [
        { label: 'Apple', value: 'apple' },
        { label: 'Pear', value: 'pear' },
      ],
    });
    const customSystem: SamblSystem = {
      recipes: {
        ...defaultSystem.recipes,
        'select-item': recipe({
          root: 'custom-select-item-root',
          content: 'custom-select-item-text',
          indicator: 'custom-select-item-indicator',
        }),
        'select-custom-item': recipe({
          root: 'custom-select-custom-item-root',
          content: 'custom-select-custom-item-text',
        }),
        'notification-provider': recipe({ root: 'custom-notification-root' }),
      },
    };
    const toaster = createToaster({ placement: 'bottom-end' });
    const { container } = render(
      <SamblProvider system={customSystem}>
        <Select.Root collection={collection} open>
          <Select.Control>
            <Select.Trigger>
              Fruit
              <Select.Indicator as="svg" aria-hidden="true" />
            </Select.Trigger>
          </Select.Control>
          <Select.Positioner>
            <Select.Content data-testid="select-content">
              <Select.Item item={collection.items[0]}>
                <Select.ItemText>Apple</Select.ItemText>
                <Select.ItemIndicator>✓</Select.ItemIndicator>
              </Select.Item>
              <Select.CustomItem item={collection.items[1]}>
                <Select.CustomItemText>Pear</Select.CustomItemText>
                <Select.CustomItemIndicator>
                  <svg aria-hidden="true" />
                </Select.CustomItemIndicator>
              </Select.CustomItem>
            </Select.Content>
          </Select.Positioner>
        </Select.Root>
        <NotificationProvider toaster={toaster}>{() => null}</NotificationProvider>
      </SamblProvider>,
    );
    expect(screen.getByTestId('select-content').className).not.toContain('custom-select-item-root');
    expect(screen.getByText('Apple').closest('[data-part="item"]')?.className).toContain(
      'custom-select-item-root',
    );
    expect(screen.getByText('Apple').parentElement?.dataset.part).toBe('item');
    expect(container.querySelector('.shared-cell__root')).toBeNull();
    expect(screen.getByText('Apple').className).toContain('custom-select-item-text');
    expect(container.querySelector('svg[data-part="indicator"]')).toBeTruthy();
    expect(container.querySelector('.custom-select-item-indicator')?.textContent).toBe('✓');
    expect(container.querySelector('svg[data-part="item-indicator"]')?.hasAttribute('hidden')).toBe(
      true,
    );
    expect(screen.getByText('Pear').closest('[data-part="item"]')?.className).toContain(
      'custom-select-custom-item-root',
    );
    expect(screen.getByText('Pear').className).toContain('custom-select-custom-item-text');
    expect(
      container
        .querySelector('[data-scope="toast"][data-part="group"]')
        ?.classList.contains('custom-notification-root'),
    ).toBe(true);
  });

  it('names meaningful icons and hides decorative ones', () => {
    const { container } = render(
      <>
        <Icon viewBox="0 0 24 24" size={24} title="Search">
          <path d="M0 0h1" />
        </Icon>
        <Icon viewBox="0 0 24 24" size={24}>
          <path d="M0 0h1" />
        </Icon>
      </>,
    );
    expect(screen.getByRole('img', { name: 'Search' }).getAttribute('width')).toBe('24');
    expect(container.querySelector('svg[aria-hidden="true"]')).toBeTruthy();
  });

  it('composes field shell and input recipes while retaining Ark validation semantics', () => {
    renderWithDesign(
      <Field.Root size="500" error>
        <Field.Label>Email</Field.Label>
        <Field.Control>
          <Input.Root type="email" name="email" />
        </Field.Control>
        <Field.SupportingStart>Required</Field.SupportingStart>
      </Field.Root>,
    );
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.className.includes('input__value--size_500')).toBe(true);
    expect(input.closest('.input__root')?.getAttribute('data-invalid')).toBe('');
    expect(input.closest('.input__root')?.className.includes('input__root--size_500')).toBe(true);
    expect(screen.getByText('Required').className.includes('shared-field-shell__error')).toBe(true);
  });
});
