// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef, useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { Button, CharacterCount, Field, InlineInput, Input, Textarea } from '../../index';

afterEach(cleanup);

const editors = {
  Input: <Input.Root defaultValue="AB12" />,
  InlineInput: <InlineInput.Root defaultValue="AB12" />,
  InlineSingleLine: <InlineInput.Root as="input" defaultValue="AB12" />,
  Textarea: <Textarea.Root defaultValue="AB12" />,
  Native: <input defaultValue="AB12" />,
  NativeTextarea: <textarea defaultValue="AB12" />,
  Masked: <Input.Root mask="AA-99" defaultValue="AB12" />,
  InlineMasked: <InlineInput.Root mask="AA-99" defaultValue="AB12" />,
};

it.each([
  [
    'Input',
    <Input.Root key="input" aria-label="Code" defaultValue="AB12">
      <Input.ClearTrigger>Clear</Input.ClearTrigger>
    </Input.Root>,
  ],
  [
    'Textarea',
    <Textarea.Root key="textarea" aria-label="Code" defaultValue="AB12">
      <Textarea.ClearTrigger>Clear</Textarea.ClearTrigger>
    </Textarea.Root>,
  ],
  [
    'InlineInput',
    <InlineInput.Root key="inline" aria-label="Code" defaultValue="AB12">
      <InlineInput.ClearTrigger>Clear</InlineInput.ClearTrigger>
    </InlineInput.Root>,
  ],
])('clears standalone %s editors through their own trigger', (_, component) => {
  render(component);
  const editor = screen.getByRole<HTMLInputElement | HTMLTextAreaElement>('textbox', {
    name: 'Code',
  });
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(editor.value).toBe('');
  expect(document.activeElement).toBe(editor);
  expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
});

it.each(Object.entries(editors))(
  'clears the %s editor, restores focus and follows native form reset',
  async (name, child) => {
    const change = vi.fn();
    const submit = vi.fn();
    render(
      <form aria-label="Form" onSubmit={submit}>
        <Field.Root onChange={change}>
          <Field.Label>Code</Field.Label>
          <Field.Control maxLength={8}>{child}</Field.Control>
          <Field.ClearTrigger>Erase</Field.ClearTrigger>
          <CharacterCount />
        </Field.Root>
      </form>,
    );
    const editor = screen.getByLabelText('Code') as HTMLInputElement | HTMLTextAreaElement;
    const initial = name.includes('Masked') ? 'AB-12' : 'AB12';
    expect(editor.value).toBe(initial);
    const count = screen.getByRole('status');
    expect(count.textContent).toBe(`${initial.length} / 8`);
    fireEvent.click(screen.getByRole('button', { name: 'Erase' }));
    expect(change).toHaveBeenCalledOnce();
    expect(submit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(editor);
    expect(editor.value).toBe('');
    expect(count.textContent).toBe('0 / 8');
    expect(screen.queryByRole('button')).toBeNull();
    act(() => editor.form?.reset());
    await waitFor(() => expect(count.textContent).toBe(`${initial.length} / 8`));
    expect(editor.value).toBe(initial);
    expect(screen.getByRole('button', { name: 'Erase' })).toBeTruthy();
    expect(change).toHaveBeenCalledOnce();
  },
);

it('uses the caller’s button with no nested button and accepts an explicit visibility override', () => {
  const onClick = vi.fn();
  const view = (visible?: boolean, disabled = false, readOnly = false) => (
    <Field.Root>
      <Field.Control disabled={disabled} readOnly={readOnly}>
        <input aria-label="Code" defaultValue="Value" />
      </Field.Control>
      <Field.ClearTrigger asChild visible={visible} onClick={onClick}>
        <Button.Root aria-label="Erase code">
          <Button.Label>Erase</Button.Label>
        </Button.Root>
      </Field.ClearTrigger>
    </Field.Root>
  );
  const { rerender } = render(view(false));
  expect(screen.queryByRole('button')).toBeNull();
  rerender(view(true, true));
  expect(screen.queryByRole('button')).toBeNull();
  rerender(view(true, false, true));
  expect(screen.queryByRole('button')).toBeNull();
  rerender(view(true));
  const action = screen.getByRole('button', { name: 'Erase code' });
  expect(action.querySelector('button')).toBeNull();
  expect(action.querySelector('svg')).toBeNull();
  fireEvent.click(action);
  expect(onClick).toHaveBeenCalledOnce();
  expect((screen.getByLabelText('Code') as HTMLInputElement).value).toBe('');
  expect(screen.getByRole('button')).toBe(action);
});

it('lets the consumer prevent clearing', () => {
  render(
    <Field.Root>
      <Field.Control>
        <input aria-label="Name" defaultValue="Sambl" />
      </Field.Control>
      <Field.ClearTrigger onClick={(event) => event.preventDefault()}>Clear</Field.ClearTrigger>
    </Field.Root>,
  );
  fireEvent.click(screen.getByRole('button'));
  expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Sambl');
});

it.each(['input', 'inline', 'textarea', 'mask'])(
  'keeps a controlled %s owned by the caller across clear, reset and child-only updates',
  (kind) => {
    const onChange = vi.fn();
    function ManagedEditor() {
      const [value, setValue] = useState('ab');
      const change = (next: string) => {
        onChange(next);
        setValue(next);
      };
      const props = {
        value,
        onChange: (event: { currentTarget: { value: string } }) =>
          change(event.currentTarget.value),
      };
      return (
        <>
          <Field.Control>
            {kind === 'textarea' ? (
              <Textarea.Root {...props} />
            ) : kind === 'inline' ? (
              <InlineInput.Root {...props} />
            ) : kind === 'mask' ? (
              <Input.Root mask="AA-99" value={value} onValueChange={change} />
            ) : (
              <Input.Root {...props} />
            )}
          </Field.Control>
          <button type="button" onClick={() => setValue('ab12')}>
            Restore
          </button>
        </>
      );
    }
    render(
      <form>
        <Field.Root>
          <Field.Label>Editor</Field.Label>
          <ManagedEditor />
          <Field.ClearTrigger>Clear</Field.ClearTrigger>
          <CharacterCount />
        </Field.Root>
      </form>,
    );
    const editor = screen.getByLabelText('Editor') as HTMLInputElement;
    const count = screen.getByRole('status');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange.mock.calls).toEqual([['']]);
    expect(editor.value).toBe('');
    expect(count.textContent).toBe('0');
    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    const expected = kind === 'mask' ? 'ab-12' : 'ab12';
    expect(editor.value).toBe(expected);
    expect(count.textContent).toBe(String(expected.length));
    act(() => editor.form?.reset());
    expect(editor.value).toBe(expected);
  },
);

it('keeps the original validation model and live editor state in all three supporting slots', async () => {
  const error = { code: 'min', message: 'Too short' };
  const view = (invalid: boolean) => (
    <Field.Root error={invalid ? error : null} required>
      <Field.Label>Team</Field.Label>
      <Field.Control>
        <input defaultValue="Go" maxLength={16} />
      </Field.Control>
      <Field.Supporting>
        {(context) => (
          <>
            {context.invalid && context.error === error && context.required && (
              <span>{context.value}</span>
            )}
            <Field.SupportingStart>
              {({ error }) =>
                error && typeof error === 'object' && 'message' in error
                  ? String(error.message)
                  : 'Your team'
              }
            </Field.SupportingStart>
            <Field.SupportingEnd>
              {({ count, maxLength, invalid }) =>
                invalid ? (
                  <span>
                    {count} of {maxLength}
                  </span>
                ) : (
                  <CharacterCount />
                )
              }
            </Field.SupportingEnd>
          </>
        )}
      </Field.Supporting>
    </Field.Root>
  );
  const { rerender } = render(view(true));
  const editor = screen.getByLabelText('Team');
  expect(screen.getByText('Go')).toBeTruthy();
  expect(screen.getByText('2 of 16')).toBeTruthy();
  expect(editor.getAttribute('aria-invalid')).toBe('true');
  await waitFor(() =>
    expect(editor.getAttribute('aria-errormessage')).toBe(screen.getByText('Too short').id),
  );
  fireEvent.input(editor, { target: { value: 'Sambl' } });
  expect(screen.getByText('5 of 16')).toBeTruthy();
  rerender(view(false));
  await waitFor(() =>
    expect(editor.getAttribute('aria-describedby')).toContain(screen.getByText('Your team').id),
  );
  expect(editor.hasAttribute('aria-errormessage')).toBe(false);
  expect(screen.getByRole('status').textContent).toBe('5 / 16');
});

it('tracks localized formatting after blur, clears the numeric model and respects cancelled resets', async () => {
  const ref = createRef<HTMLInputElement>();
  const onNumberChange = vi.fn();
  render(
    <form onReset={(event) => event.preventDefault()}>
      <Field.Root>
        <Input.Root
          ref={ref}
          aria-label="Price"
          defaultValue={1}
          mask={{ style: 'currency', currency: 'USD' }}
          onNumberChange={onNumberChange}
        >
          <Field.ClearTrigger aria-label="Erase">
            <svg aria-hidden="true" />
          </Field.ClearTrigger>
        </Input.Root>
        <CharacterCount />
      </Field.Root>
    </form>,
  );
  const editor = screen.getByLabelText('Price');
  expect(ref.current).toBe(editor);
  fireEvent.focus(editor);
  fireEvent.input(editor, { target: { value: '23' } });
  expect(screen.getByRole('status').textContent).toBe('2');
  fireEvent.blur(editor);
  expect(screen.getByRole('status').textContent).toBe('5');
  fireEvent.click(screen.getByRole('button', { name: 'Erase' }));
  expect(onNumberChange).toHaveBeenLastCalledWith(null);
  await act(async () => ref.current?.form?.reset());
  expect(ref.current?.value).toBe('');
  expect(screen.getByRole('status').textContent).toBe('0');
});
