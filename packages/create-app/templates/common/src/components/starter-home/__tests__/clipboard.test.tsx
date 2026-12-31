// @vitest-environment jsdom

import { SamblProvider } from '@sambl/ui';
import config from '@sambl/ui-config/web';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StarterHome } from '..';

function renderStarter() {
  const writeText = vi.fn<(command: string) => Promise<void>>().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  render(
    <SamblProvider config={config}>
      <StarterHome framework="Next.js" packageManager="pnpm" layout="monorepo" />
    </SamblProvider>,
  );
  return writeText;
}

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, 'clipboard');
});

describe('copy starter commands', () => {
  it('copies the command for each button, including the application directory', async () => {
    const writeText = renderStarter();
    fireEvent.click(screen.getByRole('button', { name: 'Copy first command' }));
    await screen.findByRole('button', { name: 'Command copied' });
    expect(writeText).toHaveBeenLastCalledWith('cd apps/web && pnpm sambl-ui-gen code button');
    expect(screen.getByRole('status').textContent).toBe('Command copied to the clipboard.');

    fireEvent.click(screen.getByRole('button', { name: 'Copy project design command' }));
    await screen.findByRole('button', { name: 'Copy first command' });
    expect(writeText).toHaveBeenLastCalledWith(
      'cd apps/web && pnpm sambl-ui-config init ./project-contract.json',
    );
  });

  it('announces denied clipboard access and clears the error after a successful retry', async () => {
    const writeText = renderStarter();
    writeText.mockRejectedValueOnce(new Error('Clipboard denied'));
    const copy = screen.getByRole('button', { name: 'Copy component example command' });
    fireEvent.click(copy);
    const status = screen.getByRole('status');
    await waitFor(() => expect(status.textContent).toContain('Clipboard unavailable'));
    expect(
      screen.getByText('cd apps/web && pnpm sambl-ui-gen code button', { selector: 'code' }),
    ).toBeTruthy();
    fireEvent.click(copy);
    await waitFor(() => expect(status.textContent).toBe('Command copied to the clipboard.'));
    expect(writeText).toHaveBeenLastCalledWith('cd apps/web && pnpm sambl-ui-gen code button');
  });
});
