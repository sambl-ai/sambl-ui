// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Field } from '../../field';
import { Input } from '../../input';
import { Textarea } from '../../textarea';
import { CharacterCount } from '../character-count';

afterEach(cleanup);

it('counts an uncontrolled field value and follows typing and maxlength', () => {
  render(
    <Field.Root>
      <Field.Control>
        <Input.Root aria-label="Message" defaultValue="Hi" maxLength={10} />
      </Field.Control>
      <Field.Supporting>
        <CharacterCount />
      </Field.Supporting>
    </Field.Root>,
  );
  const counter = screen.getByRole('status', { name: '2 of 10 characters' });
  expect(counter.textContent).toBe('2 / 10');
  fireEvent.input(screen.getByRole('textbox', { name: 'Message' }), {
    target: { value: 'Hello' },
  });
  expect(counter.getAttribute('aria-label')).toBe('5 of 10 characters');
  expect(counter.textContent).toBe('5 / 10');
});

it('updates for a controlled textarea value and inherits field validation', () => {
  const view = (value: string) => (
    <Field.Root invalid>
      <Field.Control>
        <Textarea.Root aria-label="Description" value={value} readOnly maxLength={20} />
      </Field.Control>
      <Field.Supporting>
        <CharacterCount />
      </Field.Supporting>
    </Field.Root>
  );
  const { rerender } = render(view('First'));
  const counter = screen.getByRole('status', { name: '5 of 20 characters' });
  expect(counter.getAttribute('data-invalid')).toBe('');
  rerender(view('Longer text'));
  expect(counter.getAttribute('aria-label')).toBe('11 of 20 characters');
  expect(counter.textContent).toBe('11 / 20');
});

it('keeps standalone explicit count and total props', () => {
  render(<CharacterCount count={7} total={25} />);
  expect(screen.getByRole('status', { name: '7 of 25 characters' }).textContent).toBe('7 / 25');
});

it('lets the caller override individual field defaults, including zero, false and a custom error', () => {
  render(
    <Field.Root error={{ message: 'Too long' }}>
      <Field.Control>
        <input aria-label="Name" defaultValue="Sambl" maxLength={10} />
      </Field.Control>
      <CharacterCount count={0} error={false} />
      <CharacterCount total={20} />
      <CharacterCount count={3} total={5} error={{ code: 'short' }} />
    </Field.Root>,
  );
  const overridden = screen.getByRole('status', { name: '0 of 10 characters' });
  expect(overridden.getAttribute('data-invalid')).toBeNull();
  for (const name of ['5 of 20 characters', '3 of 5 characters']) {
    expect(screen.getByRole('status', { name }).getAttribute('data-invalid')).toBe('');
  }
});
