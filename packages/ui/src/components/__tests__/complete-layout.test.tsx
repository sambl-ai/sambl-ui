// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithDesign } from '../../system/__tests__/test-design-provider';
import { Board } from '../board';
import { Fullscreen } from '../fullscreen';
import { Image } from '../image';
import { Shape } from '../shape';
import { Skeleton } from '../skeleton';

afterEach(cleanup);

describe('layout and media primitives', () => {
  it('lets Board.Items contain arbitrary content', () => {
    render(
      <Board.Root>
        <Board.Items>
          <button type="button">Action</button>
        </Board.Items>
      </Board.Root>,
    );
    expect(
      screen.getByRole('button', { name: 'Action' }).closest('[data-sambl-root="board"]'),
    ).not.toBeNull();
  });

  it('switches the exact Shape mask without leaking its variant onto the DOM', () => {
    const { rerender } = render(<Shape.Root shape="squircle" data-testid="shape" />);
    const root = screen.getByTestId('shape');
    const vector = root.querySelector('[data-sambl-shape-vector]');
    expect(root.getAttribute('shape')).toBeNull();
    expect(vector?.getAttribute('data-sambl-shape-vector')).toBe('squircle');
    const squircleMask = (vector as HTMLElement).style.maskImage;

    rerender(<Shape.Root shape="circle" data-testid="shape" />);
    expect(root.querySelector('[data-sambl-shape-vector="circle"]')).not.toBeNull();
    expect(
      (root.querySelector('[data-sambl-shape-vector]') as HTMLElement).style.maskImage,
    ).not.toBe(squircleMask);
  });

  it('shows image fallback on failure, then removes it after load', () => {
    const onError = vi.fn();
    const onLoad = vi.fn();
    const { rerender } = render(
      <Image.Root aspectRatio="16:9">
        <Image.Img src="/missing.png" alt="Preview" onError={onError} onLoad={onLoad} />
        <Image.Fallback>Preview unavailable</Image.Fallback>
      </Image.Root>,
    );
    const image = screen.getByRole('img', { name: 'Preview' });
    fireEvent.error(image);
    expect(onError).toHaveBeenCalledOnce();
    expect(screen.getByText('Preview unavailable')).not.toBeNull();
    expect(
      image.closest('[data-sambl-image-status]')?.getAttribute('data-sambl-image-status'),
    ).toBe('error');
    fireEvent.load(image);
    expect(onLoad).toHaveBeenCalledOnce();
    expect(screen.queryByText('Preview unavailable')).toBeNull();

    rerender(
      <Image.Root aspectRatio="16:9">
        <Image.Img src="/next.png" alt="Preview" onError={onError} onLoad={onLoad} />
        <Image.Fallback>Preview unavailable</Image.Fallback>
      </Image.Root>,
    );
    expect(screen.getByText('Preview unavailable')).not.toBeNull();
  });

  it('keeps Fullscreen dialog semantics and close interaction', async () => {
    const onOpenChange = vi.fn();
    renderWithDesign(
      <Fullscreen.Root open onOpenChange={onOpenChange}>
        <Fullscreen.Portal>
          <Fullscreen.Positioner>
            <Fullscreen.Content>
              <Fullscreen.Header>
                <Fullscreen.Title>Preferences</Fullscreen.Title>
              </Fullscreen.Header>
              <Fullscreen.Body>Dialog body</Fullscreen.Body>
              <Fullscreen.CloseTrigger>Close</Fullscreen.CloseTrigger>
            </Fullscreen.Content>
          </Fullscreen.Positioner>
        </Fullscreen.Portal>
      </Fullscreen.Root>,
    );
    expect(await screen.findByRole('dialog', { name: 'Preferences' })).not.toBeNull();
    expect(document.querySelector('.fullscreen__header > .fullscreen__title')).not.toBeNull();
    expect(document.querySelector('.fullscreen__header .nav-bar__root')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() =>
      expect(onOpenChange).toHaveBeenCalledWith(expect.objectContaining({ open: false })),
    );
  });

  it('keeps the Skeleton surface separate from its adjustable frame', () => {
    render(
      <Skeleton.Root role="status" aria-label="Loading" style={{ width: 220 }}>
        <Skeleton.Surface aria-hidden="true" />
      </Skeleton.Root>,
    );
    const skeleton = screen.getByRole('status', { name: 'Loading' });
    expect(skeleton.style.width).toBe('220px');
    expect(skeleton.children).toHaveLength(1);
    expect(skeleton.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  });
});
