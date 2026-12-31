// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithDesign as render } from '../../../system/__tests__/test-design-provider';
import { SamblProvider } from '../../../system/sambl-provider';
import { Accordion } from '../../accordion';
import { Button } from '../../button';
import { SemanticText } from '../../semantic-text';
import { Typography } from '../typography';

afterEach(cleanup);

describe('Typography', () => {
  it('applies the class generated for its semantic typography preset', () => {
    render(
      <SamblProvider
        system={{ recipes: {}, typography: { 'compact.300.accent': 'preset-compact-accent' } }}
      >
        <Typography preset="compact.300.accent" className="local-override">
          Accent
        </Typography>
      </SamblProvider>,
    );
    const text = screen.getByText('Accent');
    expect(text.classList.contains('preset-compact-accent')).toBe(true);
    expect(text.classList.contains('local-override')).toBe(true);
  });

  it('shares the project preset across a text slot and an Ark part without extra elements', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <SamblProvider
        system={{ recipes: {}, typography: { 'compact.300.accent': 'project-accent' } }}
      >
        <Button.Root>
          <Button.Label asChild preset="compact.300.accent">
            <strong>Action</strong>
          </Button.Label>
        </Button.Root>
        <Accordion.Root>
          <Accordion.Item value="settings">
            <Accordion.ItemTrigger ref={ref} preset="compact.300.accent">
              Settings
            </Accordion.ItemTrigger>
          </Accordion.Item>
        </Accordion.Root>
      </SamblProvider>,
    );
    const action = screen.getByText('Action');
    expect(action.matches('button > span > strong.project-accent')).toBe(true);
    expect(ref.current).toBe(screen.getByRole('button', { name: 'Settings' }));
    expect(ref.current?.classList.contains('project-accent')).toBe(true);
  });
  it('keeps SemanticText as a separate component recipe', () => {
    render(
      <SemanticText as="p" variant="paragraph-m">
        Paragraph
      </SemanticText>,
    );
    expect(screen.getByText('Paragraph')).toBe(screen.getByRole('paragraph'));
    expect(screen.getByText('Paragraph').getAttribute('data-sambl-root')).toBe('semantic-text');
  });
});
