// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react';
import { type ComponentProps, createRef, type Ref } from 'react';
import { afterEach, expect, expectTypeOf, it } from 'vitest';
import { renderWithDesign } from '../../../system/__tests__/test-design-provider';
import { Checkbox } from '../checkbox';

afterEach(cleanup);

it('renders built-in check and mixed marks as independent, Ark-controlled SVGs', () => {
  const ref = createRef<SVGSVGElement>();
  const example = (checked: boolean | 'indeterminate') => (
    <Checkbox.Root checked={checked} aria-label="All">
      <Checkbox.Control>
        <Checkbox.Indicator ref={ref} data-testid="check" />
        <Checkbox.Indicator indeterminate data-testid="mixed" />
      </Checkbox.Control>
    </Checkbox.Root>
  );
  const { rerender } = renderWithDesign(example(true));
  const check = screen.getByTestId('check');
  const mixed = screen.getByTestId('mixed');
  expectTypeOf<ComponentProps<typeof Checkbox.Indicator>['ref']>().toEqualTypeOf<
    Ref<SVGSVGElement> | undefined
  >();
  expect(ref.current).toBe(check);
  expect(check.matches('.checkbox__root > svg.checkbox__icon')).toBe(true);
  expect(check.getAttribute('viewBox')).toBe('0 0 24 24');
  expect(check.getAttribute('aria-hidden')).toBe('true');
  expect(check.querySelector('svg')).toBeNull();
  const path = check.querySelector('path');
  expect(path?.getAttribute('d')).toMatch(/^M4.5 12\.9142C.*L10 18\.4142L4\.5 12\.9142Z$/);
  expect(path?.getAttribute('fill')).toBe('currentColor');
  expect(path?.getAttribute('fill-rule')).toBe('evenodd');
  expect(mixed.querySelector('path')).toBeNull();
  expect(mixed.querySelector('rect')?.getAttribute('fill')).toBe('currentColor');
  for (const state of [true, false, 'indeterminate', true] as const) {
    rerender(example(state));
    expect(check.hasAttribute('hidden')).toBe(state !== true);
    expect(mixed.hasAttribute('hidden')).toBe(state !== 'indeterminate');
  }
});

it('uses custom SVG drawing children, slotted icons or an explicit empty viewBox without the check', () => {
  const example = (props: ComponentProps<typeof Checkbox.Indicator>) => (
    <Checkbox.Root checked aria-label="All">
      <Checkbox.Control>
        <Checkbox.Indicator data-testid="marker" {...props} />
      </Checkbox.Control>
    </Checkbox.Root>
  );
  const { rerender } = renderWithDesign(example({ children: <circle cx="12" cy="12" r="3" /> }));
  const marker = () => screen.getByTestId('marker');
  expect(marker().getAttribute('viewBox')).toBe('0 0 24 24');
  expect(marker().querySelector('circle')).toBeTruthy();
  expect(marker().querySelector('path')).toBeNull();
  rerender(example({ viewBox: '0 0 10 10' }));
  expect(marker().getAttribute('viewBox')).toBe('0 0 10 10');
  expect(marker().children).toHaveLength(0);
  rerender(
    example({
      asChild: true,
      children: (
        <svg aria-hidden="true" viewBox="0 0 16 16">
          <rect width="12" height="3" />
        </svg>
      ),
    }),
  );
  expect(marker().getAttribute('viewBox')).toBe('0 0 16 16');
  expect(marker().querySelector('rect')).toBeTruthy();
  expect(marker().querySelector('svg, path')).toBeNull();
});
