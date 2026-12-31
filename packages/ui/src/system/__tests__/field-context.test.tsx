// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { createRef, useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { Field, InlineInput, Input, Textarea } from '../../index';
import { renderWithDesign } from './test-design-provider';

afterEach(cleanup);
const examples = {
  NativeInput: <input />,
  NativeTextarea: <textarea />,
  Input: <Input.Root />,
  Textarea: <Textarea.Root />,
  Inline: <InlineInput.Root />,
  Masked: <Input.Root mask="999-999" />,
  InlineMask: <InlineInput.Root mask="999-999" />,
};
it.each(Object.entries(examples))(
  'passes live state and accessible relationships to %s',
  async (_, child) => {
    const view = (active: boolean) => (
      <>
        <Field.Root disabled={active} readOnly={active} required={active} error={active}>
          <Field.Label>Project</Field.Label>
          <Field.Control name="project" placeholder="Enter a project">
            {child}
          </Field.Control>
          <Field.Supporting>
            <Field.SupportingStart>{active ? 'Check' : 'Hint'}</Field.SupportingStart>
          </Field.Supporting>
        </Field.Root>
        <Input.Root aria-label="Other" />
      </>
    );
    const { container, rerender } = renderWithDesign(view(true));
    const control = screen.getByLabelText('Project');
    expect(control.getAttribute('name')).toBe('project');
    expect(control.getAttribute('placeholder')).toBe('Enter a project');
    expect(screen.getByText('Check').classList.contains('shared-field-shell__error')).toBe(true);
    expect(container.querySelectorAll('[data-scope="field"][data-part="root"]')).toHaveLength(1);
    for (const key of ['disabled', 'readonly', 'required', 'aria-invalid'])
      expect(control.hasAttribute(key)).toBe(true);
    expect(screen.getByLabelText('Other').hasAttribute('disabled')).toBe(false);
    await waitFor(() =>
      expect(
        [control.getAttribute('aria-describedby'), control.getAttribute('aria-errormessage')].join(
          ' ',
        ),
      ).toContain(screen.getByText('Check').id),
    );
    rerender(view(false));
    for (const key of ['disabled', 'readonly', 'required', 'aria-invalid'])
      expect(control.hasAttribute(key)).toBe(false);
    expect(screen.getByText('Hint').classList.contains('shared-field-shell__helper')).toBe(true);
    await waitFor(() =>
      expect(control.getAttribute('aria-describedby')).toContain(screen.getByText('Hint').id),
    );
  },
);
it('keeps false overrides, refs and the consumer change handler', () => {
  const ref = createRef<HTMLInputElement>();
  function Example() {
    const [value, setValue] = useState('');
    return (
      <Field.Root disabled invalid required readOnly>
        <Field.Control
          placeholder="inherited"
          disabled={false}
          invalid={false}
          required={false}
          readOnly={false}
        >
          <Input.Root
            placeholder="own"
            ref={ref}
            value={value}
            onChange={(event) => setValue(event.currentTarget.value)}
          />
        </Field.Control>
      </Field.Root>
    );
  }
  renderWithDesign(<Example />);
  const control = screen.getByRole('textbox');
  expect(control).toBe(ref.current);
  expect(control.getAttribute('placeholder')).toBe('own');
  for (const key of ['disabled', 'required', 'readonly', 'aria-invalid'])
    expect(control.hasAttribute(key)).toBe(false);
  fireEvent.input(control, { target: { value: 'Team' } });
  expect(ref.current?.value).toBe('Team');
});
