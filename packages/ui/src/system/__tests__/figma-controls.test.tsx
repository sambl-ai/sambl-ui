// @vitest-environment jsdom

import { LocaleProvider } from '@ark-ui/react/locale';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Button,
  CharacterCount,
  Checkbox,
  Chips,
  Field,
  InlineInput,
  Input,
  Radio,
  SamblProvider,
  SegmentedControl,
  Slider,
  Tabs,
  Textarea,
} from '../../index';
import type { RecipeFunction, SamblSystem } from '../system.types';
import { renderWithDesign } from './test-design-provider';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const segmentRecipe = Object.assign(
  ({ size }: Record<string, string | undefined> = {}) => ({ root: `segment-${size ?? 'missing'}` }),
  { variantKeys: ['size'] },
) satisfies RecipeFunction;

const system: SamblSystem = {
  recipes: {
    button: Object.assign(() => ({ root: 'button-root', content: 'button-content' }), {
      variantKeys: [],
    }),
    input: Object.assign(() => ({ root: 'input-root', icon: 'input-icon', value: 'input-value' }), {
      variantKeys: [],
    }),
    'inline-input': Object.assign(() => ({ root: 'inline-input-root' }), { variantKeys: [] }),
    slider: Object.assign(() => ({ root: 'slider-root', control: 'slider-control' }), {
      variantKeys: [],
    }),
    segment: segmentRecipe,
    'segmented-control': Object.assign(() => ({ root: 'segmented-root' }), {
      variantKeys: ['size'],
    }),
  },
};

describe('Figma control composition', () => {
  it('places an internal spacer on both sides of an implicit Content with two icons and a Label', () => {
    render(
      <SamblProvider system={system}>
        <Button.Root>
          <Button.Icon aria-hidden="true">S</Button.Icon>
          <Button.Label>Save</Button.Label>
          <Button.Icon aria-hidden="true">E</Button.Icon>
        </Button.Root>
      </SamblProvider>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(
      [...button.children].map((child) => child.getAttribute('data-sambl-compensation')),
    ).toEqual(['start', null, 'end', null]);
    expect(button.querySelectorAll('.button-content')).toHaveLength(1);
    expect(button.querySelector('.button-content')?.textContent).toBe('SSaveE');
    expect(
      button.querySelector('.button-content > [data-sambl-button-label]')?.childElementCount,
    ).toBe(0);
    expect(button.querySelector('[data-sambl-button-label]')?.textContent).toBe('Save');
  });

  it.each([
    [false, false, []],
    [true, false, ['end']],
    [false, true, ['start']],
    [true, true, ['start', 'end']],
  ] as const)('balances only Label and Icon with start=%s and end=%s', (start, end, expected) => {
    const content = (middle: ReactNode) => (
      <>
        {start && <Button.Icon aria-hidden="true">+</Button.Icon>}
        {middle}
        {end && <Button.Icon aria-hidden="true">→</Button.Icon>}
      </>
    );
    const labeled = content(<Button.Label>Save</Button.Label>);
    const custom = content(<kbd>⌘S</kbd>);
    renderWithDesign(
      <>
        <Button.Root>{labeled}</Button.Root>
        <Button.Root asChild>
          <a href="#save">{labeled}</a>
        </Button.Root>
        <Button.Root>{custom}</Button.Root>
        <Button.Root asChild>
          <a href="#shortcut">{custom}</a>
        </Button.Root>
      </>,
    );
    for (const role of ['button', 'link']) {
      const root = screen.getByRole(role, { name: 'Save' });
      expect(root.querySelectorAll('.button__compensation')).toHaveLength(expected.length);
      expect(root.querySelectorAll(':scope > .button__content')).toHaveLength(1);
      const shortcut = screen.getByRole(role, { name: '⌘S' });
      expect(shortcut.querySelector('[data-sambl-compensation]')).toBeNull();
      const spaces = root.querySelectorAll(':scope > .button__compensation');
      expect(Array.from(spaces, (el) => el.getAttribute('data-sambl-compensation'))).toEqual(
        expected,
      );
    }
  });

  it('keeps an icon-only action and a custom loader free of compensation', () => {
    const { container } = renderWithDesign(
      <>
        <Button.Root aria-label="Add">
          <Button.Icon>
            <svg>
              <title>Add</title>
            </svg>
          </Button.Icon>
        </Button.Root>
        <Button.Root loading loadingLabel="Saving" loadingIndicator={<span>Pending…</span>}>
          <Button.Icon>+</Button.Icon>
          <Button.Label>Save</Button.Label>
        </Button.Root>
      </>,
    );
    expect(container.querySelector('.button__compensation')).toBeNull();
    const busy = screen.getByRole('button', { name: 'Saving' });
    expect(busy.textContent).toBe('Pending…');
    expect(busy.getAttribute('aria-busy')).toBe('true');
  });

  it('places Input accessories beside the editor and shows loading', () => {
    render(
      <SamblProvider system={system}>
        <Input.Root loading aria-label="Account" placeholder="Account">
          <Input.AddonStart aria-hidden="true">@</Input.AddonStart>

          <Input.AddonEnd aria-hidden="true">⌄</Input.AddonEnd>
        </Input.Root>
      </SamblProvider>,
    );
    const input = screen.getByRole('textbox', { name: 'Account' });
    const root = input.closest('.input-root');
    expect(root?.getAttribute('aria-busy')).toBe('true');
    expect(input.parentElement).toBe(root);
    expect(root?.querySelector('[data-sambl-input-content]')).toBeNull();
    expect(root?.children[0]?.textContent).toBe('@');
    expect(root?.children[2]?.textContent).toBe('⌄');
    expect(root?.querySelector('[data-sambl-input-loader]')).toBeTruthy();
    fireEvent.change(input, { target: { value: 'alex' } });
    expect((input as HTMLInputElement).value).toBe('alex');
  });

  it('renders only externally supplied indicators on checked controls', () => {
    const { container } = render(
      <>
        <Checkbox.Root checked>
          <Checkbox.Control>
            <Checkbox.Indicator>
              <span data-mark="check" />
            </Checkbox.Indicator>
          </Checkbox.Control>
          <span>Terms</span>
        </Checkbox.Root>
        <Radio.Root value="first">
          <Radio.Item value="first">
            <Radio.ItemControl>
              <Radio.Indicator as="span" data-mark="circle" />
            </Radio.ItemControl>
            <span>First</span>
          </Radio.Item>
          <Radio.Item value="second">
            <Radio.ItemControl>
              <Radio.Indicator as="span" data-mark="circle" />
            </Radio.ItemControl>
            <span>Second</span>
          </Radio.Item>
        </Radio.Root>
      </>,
    );
    const checkboxIcon = container.querySelector('[data-sambl-root="checkbox"] [data-mark]');
    expect(checkboxIcon).toBeTruthy();
    const radioIcons = container.querySelectorAll('[data-sambl-root="radio"] [data-mark]');
    expect(radioIcons).toHaveLength(1);
    expect(radioIcons[0]?.closest('[data-state="checked"]')).toBeTruthy();
    expect(radioIcons[0]).toBeInstanceOf(HTMLSpanElement);
    expect(radioIcons[0]?.closest('svg')).toBeNull();
  });

  it('propagates Segmented Control size to each item without exposing a position prop', () => {
    const { container } = render(
      <SamblProvider system={system}>
        <SegmentedControl.Root size="400" defaultValue="first">
          <SegmentedControl.Item value="first" position="absolute">
            <SegmentedControl.Item.Control />
            <SegmentedControl.Item.Label>First</SegmentedControl.Item.Label>
          </SegmentedControl.Item>
          <SegmentedControl.Item value="second">
            <SegmentedControl.Item.Control />
            <SegmentedControl.Item.Label>Second</SegmentedControl.Item.Label>
          </SegmentedControl.Item>
        </SegmentedControl.Root>
      </SamblProvider>,
    );
    const items = container.querySelectorAll('[data-sambl-root="segment"]');
    expect(items).toHaveLength(2);
    expect([...items].every((item) => !item.hasAttribute('data-position'))).toBe(true);
    expect(items[0]?.className).toContain('sambl-style-');
    expect(container.ownerDocument.head.textContent).toContain('position:absolute');
    expect(container.querySelectorAll('.segment-400')).toHaveLength(2);
  });

  it('keeps a local indicator inside each Tab trigger', () => {
    render(
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Trigger value="one">One</Tabs.Trigger>
          <Tabs.Trigger value="two">Two</Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>,
    );
    for (const trigger of screen.getAllByRole('tab')) {
      expect(trigger.querySelector('[data-sambl-tab-indicator]')).toBeTruthy();
      expect(trigger.querySelector('[aria-hidden="true"]')).toBeTruthy();
    }
  });

  it('wraps InlineInput by default with affixes outside its editable value', () => {
    render(
      <SamblProvider system={system}>
        <InlineInput.Root aria-label="Price" defaultValue="42">
          <InlineInput.AddonStart>$</InlineInput.AddonStart>

          <InlineInput.AddonEnd>USD</InlineInput.AddonEnd>
        </InlineInput.Root>
      </SamblProvider>,
    );
    const input = screen.getByRole('textbox', { name: 'Price' });
    expect(input).toBeInstanceOf(HTMLTextAreaElement);
    expect(input.closest('[data-sambl-inline-field]')?.textContent).toBe('$42USD');
    expect(input.classList.contains('inline-input-root')).toBe(true);
  });

  it('keeps multiline InlineInput editable and lets Field.ClearTrigger clear the native value', () => {
    render(
      <>
        <InlineInput.Root aria-label="Note" rows={2} defaultValue="First line" />
        <Field.Root>
          <Input.Root aria-label="Code" defaultValue="ABC">
            <Field.ClearTrigger>Clear input</Field.ClearTrigger>
          </Input.Root>
        </Field.Root>
      </>,
    );
    const note = screen.getByRole('textbox', { name: 'Note' }) as HTMLTextAreaElement;
    expect(note).toBeInstanceOf(HTMLTextAreaElement);
    fireEvent.change(note, { target: { value: 'First\nSecond' } });
    expect(note.value).toBe('First\nSecond');
    const code = screen.getByRole('textbox', { name: 'Code' }) as HTMLInputElement;
    fireEvent.click(screen.getByRole('button', { name: 'Clear input' }));
    expect(code.value).toBe('');
  });

  it.each(['400', '500', '600'] as const)(
    'shares size %s with both optional input addons',
    (size) => {
      const { container } = renderWithDesign(
        <Input.Root size={size} aria-label="Amount">
          <Input.AddonStart>$</Input.AddonStart>

          <Input.AddonEnd>USD</Input.AddonEnd>
        </Input.Root>,
      );
      for (const position of ['start', 'end'])
        expect(
          container.querySelector(`.input__addon[data-sambl-addon="${position}"]`)?.className,
        ).toContain(`--size_${size}`);
    },
  );
  it('composes token-backed addons without injected icons and supports an explicit icon', () => {
    const { container } = render(
      <>
        <Input.AddonStart>USD</Input.AddonStart>
        <Input.AddonStart>
          <span>Explicit icon</span>Custom
        </Input.AddonStart>
        <Input.AddonEnd>
          <button type="button">Choose</button>
        </Input.AddonEnd>
      </>,
    );
    expect(container.querySelector('[data-sambl-addon-plus]')).toBeNull();
    expect(screen.getByText('Explicit icon')).toBeTruthy();
    expect(screen.getByText('USD')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Choose' })).toBeTruthy();
  });

  it('links Field labels and keeps textareas one row by default', () => {
    render(
      <>
        <Field.Root>
          <Field.LabelRow>
            <Field.Label>Code</Field.Label>
            <Field.LabelEnd>Optional</Field.LabelEnd>
          </Field.LabelRow>
          <Field.Control>
            <Input.Root />
          </Field.Control>
          <Field.Supporting>
            <Field.SupportingStart>Enter your code</Field.SupportingStart>
            <Field.SupportingEnd>
              <CharacterCount count={2} total={8} />
            </Field.SupportingEnd>
          </Field.Supporting>
        </Field.Root>
        <Textarea.Root aria-label="Standalone note" />
        <Field.Root>
          <Field.Label>Long note</Field.Label>
          <Field.Control>
            <Textarea.Root />
          </Field.Control>
        </Field.Root>
      </>,
    );
    expect(screen.getByRole('textbox', { name: 'Code' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Standalone note' }).getAttribute('rows')).toBe('1');
    expect(screen.getByRole('textbox', { name: 'Long note' }).getAttribute('rows')).toBe('1');
    expect(screen.getByRole('status', { name: '2 of 8 characters' })).toBeTruthy();
  });

  it('keeps field accessories external and optional', () => {
    const { container } = render(
      <Field.Root>
        <Field.Label>Search</Field.Label>
        <Field.Control>
          <Input.Root type="search">
            <Input.AddonStart>From</Input.AddonStart>

            <Input.AddonEnd>
              <button type="button">Run</button>
            </Input.AddonEnd>
          </Input.Root>
        </Field.Control>
      </Field.Root>,
    );
    expect(container.querySelector('svg,img')).toBeNull();
    expect(screen.getByRole('searchbox', { name: 'Search' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Run' })).toBeTruthy();
  });
  it('passes intent and size through Chips while preserving explicit item overrides', () => {
    renderWithDesign(
      <Chips.Root size="400" intent="neutral" defaultValue={['design']}>
        <Chips.Items>
          <Chips.Item value="design">Design</Chips.Item>
          <Chips.Item disabled intent="brand" size="500" value="code">
            Code
          </Chips.Item>
        </Chips.Items>
      </Chips.Root>,
    );
    const [design, code] = screen.getAllByRole('radio');
    expect(design.className).toContain('chip__root--intent_neutral');
    expect(design.className).toContain('chip__root--size_400');
    expect(code.className).toContain('chip__root--intent_brand');
    expect(code.className).toContain('chip__root--size_500');
    fireEvent.click(code);
    expect(design.getAttribute('aria-checked')).toBe('true');
  });
  it('attaches slider geometry slots to the interactive Ark surface', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const { container } = render(
      <SamblProvider system={system}>
        <Slider.Root defaultValue={[50]}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb index={0}>
              <Slider.HiddenInput />
            </Slider.Thumb>
          </Slider.Control>
        </Slider.Root>
      </SamblProvider>,
    );
    expect(container.querySelector('.slider-root')).toBeTruthy();
    expect(container.querySelector('.slider-control')).toBeTruthy();
    expect(container.querySelector('[role="slider"]')).toBeTruthy();
    const range = container.querySelector('[data-scope="slider"][data-part="range"]');
    expect(range?.getAttribute('style')).toContain('var(--slider-thumb-offset-0)');
    expect(container.querySelector('[role="slider"]')?.getAttribute('style')).toContain(
      'var(--slider-thumb-transform)',
    );
  });

  it('anchors range fill to the last thumb in RTL and keeps vertical Ark positioning', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const { container } = render(
      <>
        <LocaleProvider locale="ar-SA">
          <Slider.Root defaultValue={[20, 80]}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb index={0}>
                <Slider.HiddenInput />
              </Slider.Thumb>
              <Slider.Thumb index={1}>
                <Slider.HiddenInput />
              </Slider.Thumb>
            </Slider.Control>
          </Slider.Root>
        </LocaleProvider>
        <Slider.Root orientation="vertical" defaultValue={[50]}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb index={0}>
              <Slider.HiddenInput />
            </Slider.Thumb>
          </Slider.Control>
        </Slider.Root>
      </>,
    );
    const ranges = container.querySelectorAll<HTMLElement>(
      '[data-scope="slider"][data-part="range"]',
    );
    expect(ranges[0]?.style.left).toContain('var(--slider-thumb-offset-1)');
    expect(ranges[0]?.style.right).toContain('var(--slider-thumb-offset-0)');
    expect(ranges[1]?.style.left).toBe('');
    expect(ranges[1]?.style.top).toContain('var(--slider-range-end)');
  });
});
