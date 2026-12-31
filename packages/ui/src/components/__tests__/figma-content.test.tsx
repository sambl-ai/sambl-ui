// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithDesign as render } from '../../system/__tests__/test-design-provider';
import { Cell } from '../cell';
import { Icon } from '../icon';
import { Loader } from '../loader';
import { RichIcon } from '../rich-icon';
import { SemanticText } from '../semantic-text';
import { Separator } from '../separator';

afterEach(cleanup);

describe('Figma content component anatomy', () => {
  it('keeps a centered quarter-arc inside the token-colored Loader track', () => {
    render(
      <Loader.Root role="status" aria-label="Loading">
        <Loader.Track />
        <Loader.Indicator />
      </Loader.Root>,
    );
    const root = screen.getByRole('status', { name: 'Loading' });
    const track = root.querySelector('.loader__track');
    const indicator = root.querySelector('.loader__indicator');
    const svg = indicator?.querySelector('svg');
    const arc = svg?.querySelector('circle');
    expect(track).toBeTruthy();
    expect(track?.querySelector('svg')?.getAttribute('viewBox')).toBeNull();
    expect(track?.querySelector('circle')?.getAttribute('stroke')).toBe('currentColor');
    expect(indicator).toBeTruthy();
    expect(svg?.getAttribute('viewBox')).toBeNull();
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(arc).toBeTruthy();
    expect(arc?.getAttribute('cx')).toBe('50%');
    expect(arc?.getAttribute('cy')).toBe('50%');
    expect(arc?.getAttribute('vector-effect')).toBe('non-scaling-stroke');
    expect(arc?.getAttribute('stroke')).toBe('currentColor');
    expect(arc?.getAttribute('stroke-dasharray')).toBe('25 75');
  });

  it('changes the Rich Icon SVG mask and matching stroke when Shape changes', () => {
    const { rerender } = render(
      <RichIcon.Root shape="circle" size="900" data-testid="icon">
        <RichIcon.Graphic>
          <Icon viewBox="0 0 24 24" data-testid="atomic-icon">
            <path d="M12 4v16" />
          </Icon>
        </RichIcon.Graphic>
        <RichIcon.Stroke data-testid="stroke" />
      </RichIcon.Root>,
    );
    const circleMask = screen.getByTestId('icon').style.getPropertyValue('--sambl-rich-icon-mask');
    const circleStroke = screen.getByTestId('stroke').querySelector('path')?.getAttribute('d');
    expect(screen.getByTestId('atomic-icon').getAttribute('class') ?? '').not.toContain(
      'rich-icon__root',
    );
    expect(screen.getByTestId('atomic-icon').getAttribute('width')).toBe('1em');
    rerender(
      <RichIcon.Root shape="rectangle" size="900" data-testid="icon">
        <RichIcon.Graphic>
          <Icon viewBox="0 0 24 24" data-testid="atomic-icon">
            <path d="M12 4v16" />
          </Icon>
        </RichIcon.Graphic>
        <RichIcon.Stroke data-testid="stroke" />
      </RichIcon.Root>,
    );
    expect(screen.getByTestId('icon').style.getPropertyValue('--sambl-rich-icon-mask')).not.toBe(
      circleMask,
    );
    expect(screen.getByTestId('icon').style.maskImage).toBe('');
    expect(screen.getByTestId('stroke').querySelector('path')?.getAttribute('d')).not.toBe(
      circleStroke,
    );
    expect(screen.getByTestId('icon').getAttribute('shape')).toBeNull();
  });

  it('maps semantic text style and Cell layout size without leaking them to native DOM', () => {
    render(
      <>
        <SemanticText variant="paragraph-m" style={{ opacity: 0.75 }} data-testid="semantic-text">
          Body copy
        </SemanticText>
        <Cell.Root size="md" data-testid="cell">
          <Cell.Addon>Leading</Cell.Addon>
          <Cell.Content>Content</Cell.Content>
        </Cell.Root>
      </>,
    );
    const text = screen.getByTestId('semantic-text');
    const cell = screen.getByTestId('cell');
    expect(text.className).toContain('semantic-text__root--variant_paragraph-m');
    expect(text.getAttribute('variant')).toBeNull();
    expect(text.textContent).toBe('Body copy');
    expect(text.childElementCount).toBe(0);
    expect(text.style.opacity).toBe('0.75');
    expect(cell.className).toContain('shared-cell__root--size_md');
    expect(cell.className).toContain('shared-cell__root');
    expect(cell.querySelectorAll('.shared-cell-addon__root')).toHaveLength(1);
    expect(cell.querySelectorAll('.shared-cell__content')).toHaveLength(1);
  });

  it('exposes the Figma separator direction to CSS and accessibility', () => {
    render(<Separator direction="vertical" data-testid="separator" />);
    const separator = screen.getByRole('separator');
    expect(separator.getAttribute('aria-orientation')).toBe('vertical');
    expect(separator.getAttribute('data-direction')).toBe('vertical');
    expect(separator.getAttribute('direction')).toBeNull();
  });
});
