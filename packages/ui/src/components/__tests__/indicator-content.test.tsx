// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react';
import { type ComponentProps, createRef, type ReactNode, type Ref } from 'react';
import { afterEach, expect, expectTypeOf, it } from 'vitest';
import { renderWithDesign } from '../../system/__tests__/test-design-provider';
import { Checkbox, createListCollection, Icon, Input, Radio, Select } from '..';

afterEach(cleanup);

// An application marker can render its own content without accepting any props.
function Mark() {
  return <span>✓</span>;
}

function Mixed() {
  return <span>−</span>;
}

function visibleMark(text: string) {
  const mark = screen.queryByText(text);
  return Boolean(mark && !mark.closest('[hidden]') && getComputedStyle(mark).display !== 'none');
}

it('keeps caller-owned check and mixed marks mutually exclusive without prop forwarding', () => {
  const field = (checked: boolean | 'indeterminate') => (
    <Checkbox.Root checked={checked} aria-label="All">
      <Checkbox.Control>
        <Checkbox.Indicator>
          <Mark />
        </Checkbox.Indicator>
        <Checkbox.Indicator as={Mixed} indeterminate />
      </Checkbox.Control>
    </Checkbox.Root>
  );
  const { rerender } = renderWithDesign(field(false));
  for (const state of [false, true, 'indeterminate', false] as const) {
    rerender(field(state));
    expect(visibleMark('✓')).toBe(state === true);
    expect(visibleMark('−')).toBe(state === 'indeterminate');
  }
});

it('hides arbitrary marks on unselected regular and custom Select items', () => {
  const collection = createListCollection({ items: ['first', 'second'] });
  const choices = (value: string[]) => (
    <Select.Root collection={collection} value={value} open>
      <Select.Control>
        <Select.Trigger>Choose</Select.Trigger>
      </Select.Control>
      <Select.Positioner>
        <Select.Content>
          <Select.Item item="first">
            <Select.ItemText>First</Select.ItemText>
            <Select.ItemIndicator>
              <Mark />
            </Select.ItemIndicator>
          </Select.Item>
          <Select.CustomItem item="second">
            <Select.CustomItemText>Second</Select.CustomItemText>
            <Select.CustomItemIndicator>
              <Mixed />
            </Select.CustomItemIndicator>
          </Select.CustomItem>
        </Select.Content>
      </Select.Positioner>
    </Select.Root>
  );
  const { rerender } = renderWithDesign(choices([]));
  for (const selected of [[], ['first'], ['second'], []]) {
    rerender(choices(selected));
    expect(visibleMark('✓')).toBe(selected.includes('first'));
    expect(visibleMark('−')).toBe(selected.includes('second'));
  }
});

it('exposes SVG refs for the radio indicator and graphics, and a span ref for text', () => {
  const dot = createRef<SVGSVGElement>();
  const replacement = createRef<HTMLSpanElement>();
  const text = createRef<HTMLSpanElement>();
  const graphic = createRef<SVGSVGElement>();
  renderWithDesign(
    <>
      <Radio.Root value="a">
        <Radio.Item value="a">
          <Radio.ItemControl>
            <Radio.Indicator ref={dot} />
          </Radio.ItemControl>
          A
        </Radio.Item>
      </Radio.Root>
      <Radio.Root value="b">
        <Radio.Item value="b">
          <Radio.ItemControl>
            <Radio.Indicator as="span" ref={replacement}>
              ✓
            </Radio.Indicator>
          </Radio.ItemControl>
          B
        </Radio.Item>
      </Radio.Root>
      <Input.Root aria-label="Amount">
        <Input.AddonStart ref={text}>USD</Input.AddonStart>

        <Input.AddonEnd>
          <Icon ref={graphic} viewBox="0 0 20 20" />
        </Input.AddonEnd>
      </Input.Root>
    </>,
  );
  expect(dot.current).toBeInstanceOf(SVGSVGElement);
  expect(replacement.current).toBe(screen.getByText('✓'));
  expect(replacement.current).toBeInstanceOf(HTMLSpanElement);
  expect(text.current).toBe(screen.getByText('USD'));
  expect(graphic.current).toBeInstanceOf(SVGSVGElement);
  expectTypeOf<ComponentProps<typeof Radio.Indicator>['ref']>().toEqualTypeOf<
    Ref<SVGSVGElement> | undefined
  >();
});

it('uses the Radio icon slot for SVG drawing children and standalone replacements', () => {
  const ref = createRef<SVGSVGElement>();
  const field = (children: ReactNode, props: ComponentProps<typeof Radio.Indicator> = {}) => (
    <Radio.Root value="a">
      <Radio.Item value="a">
        <Radio.ItemControl>
          <Radio.Indicator ref={ref} className="chosen" {...props}>
            {children}
          </Radio.Indicator>
        </Radio.ItemControl>
        A
      </Radio.Item>
    </Radio.Root>
  );
  const { container, rerender } = renderWithDesign(field(<path d="M2 12h20" />));
  expect(ref.current?.querySelector('path')?.namespaceURI).toBe('http://www.w3.org/2000/svg');
  expect(ref.current?.getAttribute('viewBox')).toBe('0 0 24 24');
  expect(container.querySelector('circle')).toBeNull();
  rerender(
    field(
      <svg viewBox="0 0 8 8" aria-hidden="true">
        <rect x="2" y="2" width="4" height="4" />
      </svg>,
    ),
  );
  expect(container.querySelectorAll('svg')).toHaveLength(1);
  expect(ref.current).toBe(container.querySelector('.radio__root > svg.radio__icon.chosen'));
  expect(ref.current?.getAttribute('viewBox')).toBe('0 0 8 8');
  expect(ref.current?.querySelector('rect')).toBeTruthy();
  expect(container.querySelector('circle, path')).toBeNull();
  for (const as of ['svg', Icon] as const) {
    rerender(field(<path d="M2 12h20" />, { as }));
    expect(ref.current?.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(ref.current?.querySelector('path')).toBeTruthy();
  }
  rerender(field(undefined, { viewBox: '0 0 8 8' }));
  expect(ref.current?.getAttribute('viewBox')).toBe('0 0 8 8');
  expect(ref.current?.querySelector('circle')).toBeNull();
  rerender(field(<svg viewBox="0 0 10 10" aria-hidden="true" />, { asChild: true }));
  expect(ref.current?.getAttribute('viewBox')).toBe('0 0 10 10');
  expect(container.querySelectorAll('svg')).toHaveLength(1);
});
