import { type RenderResult, render } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { defaultSystem } from '../../generated/system';
import { SamblProvider } from '../sambl-provider';

/** Explicit fixture for assertions about compiled recipe classes, separate from unstyled behavior. */
export function TestDesignProvider({ children }: { children: ReactNode }) {
  return (
    <SamblProvider system={defaultSystem} resetCss={false}>
      {children}
    </SamblProvider>
  );
}

export const renderWithDesign = (element: ReactElement): RenderResult =>
  render(element, { wrapper: TestDesignProvider });
