import { Box, Field, Input, Slider, Textarea } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { PasswordExample, SearchExample } from './library/internal/field-examples';

const meta = {
  title: 'Figma/Composition references',
  parameters: { layout: 'padded' },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Fields: Story = {
  render: () => (
    <Box className="story-stack" width={384} maxWidth="100%">
      <Field.Root size="600" data-testid="figma-text-field">
        <Field.Label>Text label</Field.Label>
        <Field.Control>
          <Input.Root placeholder="Placeholder" />
        </Field.Control>
      </Field.Root>
      <PasswordExample label="Password label" testId="figma-password-field" />
      <SearchExample label="Search label" testId="figma-search-field" />
      <Field.Root size="600" data-testid="figma-textarea-field">
        <Field.Label>Textarea label</Field.Label>
        <Field.Control>
          <Textarea.Root placeholder="Placeholder" />
        </Field.Control>
      </Field.Root>
    </Box>
  ),
};

export const Range: Story = {
  render: () => (
    <Box width={288}>
      <Slider.Root defaultValue={[60]} aria-label={['Figma slider']}>
        <Slider.Control>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb index={0}>
            <Slider.HiddenInput />
          </Slider.Thumb>
        </Slider.Control>
      </Slider.Root>
    </Box>
  ),
};
