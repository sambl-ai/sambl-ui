// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { CharacterCount, Field, Input } from '../../index';

afterEach(cleanup);

it('tracks the restored uncontrolled value after a native form reset', async () => {
  render(
    <form aria-label="Profile">
      <Field.Root>
        <Field.Control>
          <Input.Root aria-label="Name" defaultValue="Al" maxLength={12} />
        </Field.Control>
        <CharacterCount />
      </Field.Root>
    </form>,
  );
  const form = screen.getByRole('form', { name: 'Profile' }) as HTMLFormElement;
  const input = screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement;
  const counter = screen.getByRole('status');
  fireEvent.input(input, { target: { value: 'Alexander' } });
  expect(counter.getAttribute('aria-label')).toBe('9 of 12 characters');
  act(() => form.reset());
  expect(input.value).toBe('Al');
  await waitFor(() => expect(counter.getAttribute('aria-label')).toBe('2 of 12 characters'));
});

it('keeps the field wrapper ref and its input events when using asChild', () => {
  const ref = createRef<HTMLDivElement>();
  const onInputCapture = vi.fn();
  render(
    <Field.Root asChild ref={ref} onInputCapture={onInputCapture}>
      <div>
        <Field.Control>
          <Input.Root aria-label="Message" defaultValue="Hi" maxLength={5} />
        </Field.Control>
        <CharacterCount />
      </div>
    </Field.Root>,
  );
  expect(ref.current).toBeTruthy();
  const input = screen.getByRole('textbox', { name: 'Message' });
  fireEvent.input(input, { target: { value: 'Hello' } });
  expect(onInputCapture).toHaveBeenCalledOnce();
  expect(screen.getByRole('status').getAttribute('aria-label')).toBe('5 of 5 characters');
});

it('counts only the field editor when its leading addon contains an input', () => {
  render(
    <Field.Root>
      <Field.Label>Phone</Field.Label>
      <Field.Control>
        <Input.Root defaultValue="123" maxLength={10}>
          <Input.AddonStart>
            <input aria-label="Dial code" defaultValue="+7" maxLength={4} />
          </Input.AddonStart>
        </Input.Root>
      </Field.Control>
      <CharacterCount />
    </Field.Root>,
  );
  const count = screen.getByRole('status');
  expect(count.getAttribute('aria-label')).toBe('3 of 10 characters');
  fireEvent.input(screen.getByLabelText('Phone'), { target: { value: '12345' } });
  expect(count.getAttribute('aria-label')).toBe('5 of 10 characters');
  fireEvent.input(screen.getByLabelText('Dial code'), { target: { value: '+380' } });
  expect(count.getAttribute('aria-label')).toBe('5 of 10 characters');
});
