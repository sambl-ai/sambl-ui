// @vitest-environment jsdom
import { LocaleProvider } from '@ark-ui/react/locale';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithDesign } from '../../../system/__tests__/test-design-provider';
import { Slider } from '../slider';

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Slider anatomy', () => {
  it('anchors a single value range at the start edge in both directions', () => {
    const { container } = renderWithDesign(
      <>
        <Slider.Root defaultValue={[3]} min={0} max={5} aria-label={['LTR value']}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb index={0}>
              <Slider.HiddenInput />
            </Slider.Thumb>
          </Slider.Control>
        </Slider.Root>
        <LocaleProvider locale="ar-SA">
          <Slider.Root defaultValue={[3]} min={0} max={5} aria-label={['RTL value']}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb index={0}>
                <Slider.HiddenInput />
              </Slider.Thumb>
            </Slider.Control>
          </Slider.Root>
        </LocaleProvider>
      </>,
    );
    const [ltr, rtl] = container.querySelectorAll<HTMLElement>('[data-part="range"]');
    expect(ltr?.style.left).toBe('0%');
    expect(ltr?.style.right).toContain('var(--slider-thumb-offset-0)');
    expect(rtl?.style.right).toBe('0%');
    expect(rtl?.style.left).toContain('var(--slider-thumb-offset-0)');
  });

  it('renders a separate contract focus ring for each range thumb', () => {
    const { container } = renderWithDesign(
      <Slider.Root defaultValue={[25, 75]} aria-label={['Start', 'End']}>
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
      </Slider.Root>,
    );
    const thumbs = container.querySelectorAll('[data-part="thumb"]');
    expect(thumbs).toHaveLength(2);
    for (const thumb of thumbs) {
      expect(thumb.querySelector('.slider__focus-ring[aria-hidden="true"]')).not.toBeNull();
      expect(thumb.querySelector('input')).not.toBeNull();
    }
  });

  it('allows a custom focus ring without rendering a duplicate', () => {
    const { container } = renderWithDesign(
      <Slider.Root defaultValue={[50]} aria-label={['Value']}>
        <Slider.Control>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb index={0}>
            <Slider.FocusRing aria-hidden="true" data-custom-ring="" />
            <Slider.HiddenInput />
          </Slider.Thumb>
        </Slider.Control>
      </Slider.Root>,
    );
    expect(container.querySelectorAll('.slider__focus-ring')).toHaveLength(1);
    expect(container.querySelector('[data-custom-ring]')).not.toBeNull();
  });
});
