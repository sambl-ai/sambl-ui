// @vitest-environment jsdom

import { cleanup, fireEvent } from '@testing-library/react';
import type { ComponentType, ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderWithDesign } from '../../../system/__tests__/test-design-provider';
import { Button } from '../../button';
import { FlexButton } from '../../flex-button';

afterEach(cleanup);
checkLoading('Button', Button.Root);
checkLoading('FlexButton', FlexButton.Root);
function checkLoading(
  name: string,
  Root: ComponentType<{
    children: ReactNode;
    onClick?: () => void;
    type?: 'submit';
    loading?: boolean;
    asChild?: boolean;
  }>,
) {
  it(`${name} blocks submit, slotted links and their handlers while loading`, () => {
    const action = vi.fn();
    const view = renderWithDesign(
      <form
        onSubmit={(e) => {
          e.preventDefault();
          action();
        }}
      >
        <Root type="submit" loading onClick={action}>
          Save
        </Root>
        <Root asChild loading onClick={action}>
          <a href="#sent" {...{ onClick: action, onKeyDown: action }}>
            Save
          </a>
        </Root>
        <Root asChild loading>
          <button type="submit" onClick={action}>
            Send
          </button>
        </Root>
      </form>,
    );
    const elements = view.container.querySelectorAll('button,a');
    expect(elements).toHaveLength(3);
    for (const el of elements) {
      expect(el.getAttribute('aria-busy')).toBe('true');
      expect(el.matches('button:disabled,a:not([href])')).toBe(true);
      fireEvent.click(el);
      fireEvent.keyDown(el, { key: 'Enter' });
      fireEvent.keyDown(el, { key: ' ' });
    }
    expect(action).not.toHaveBeenCalled();
    view.rerender(
      <Root asChild>
        <a href="#sent" {...{ onClick: action }}>
          Save
        </a>
      </Root>,
    );
    fireEvent.click(view.getByText('Save'));
    expect(action).toHaveBeenCalledOnce();
  });
}
