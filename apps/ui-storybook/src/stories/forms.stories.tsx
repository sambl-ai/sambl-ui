import { Field, InlineInput, Input, Textarea } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

const meta = { title: 'Components/Forms' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Validation: Story = {
  render: () => {
    const [email, setEmail] = useState('');
    const invalid = email.length > 0 && !email.includes('@');
    return (
      <div className="story-form">
        <Field.Root size="600" error={invalid} required>
          <Field.Label>Email</Field.Label>
          <Field.Control>
            <Input.Root
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
            />
          </Field.Control>
          <Field.SupportingStart>
            {invalid ? 'Enter a valid email address.' : 'We will send a receipt here.'}
          </Field.SupportingStart>
        </Field.Root>
        <Field.Root size="600">
          <Field.Label>Message</Field.Label>
          <Field.Control>
            <Textarea.Root placeholder="Your message" />
          </Field.Control>
          <Field.SupportingStart>Optional details</Field.SupportingStart>
        </Field.Root>
        <Field.Root size="600">
          <Field.Label>Reference</Field.Label>
          <Field.Control>
            <Input.Root placeholder="Reference number" />
          </Field.Control>
        </Field.Root>
      </div>
    );
  },
};

export const SharedFieldContext: Story = {
  render: () => {
    const [invalid, setInvalid] = useState(false);
    return (
      <div className="story-form">
        <Field.Root error={invalid} required>
          <Field.Label>Project</Field.Label>
          <Field.Control>
            <Input.Root onChange={(e) => setInvalid(e.currentTarget.value.length < 3)} />
          </Field.Control>
          <Field.SupportingStart>
            {invalid ? 'Project name is too short.' : 'Use at least three characters.'}
          </Field.SupportingStart>
        </Field.Root>
        <Field.Root readOnly>
          <Field.Label>Reference</Field.Label>
          <Field.Control>
            <InlineInput.Root defaultValue="A-154" />
          </Field.Control>
        </Field.Root>
        <Field.Root disabled>
          <Field.Label>Notes</Field.Label>
          <Field.Control>
            <Textarea.Root rows={2} />
          </Field.Control>
        </Field.Root>
      </div>
    );
  },
};
