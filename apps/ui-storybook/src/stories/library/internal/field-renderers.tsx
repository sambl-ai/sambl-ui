import { Box, CharacterCount, Field, InlineInput, Input, Textarea } from '@sambl/ui';
import type { ReactElement } from 'react';
import { clearAction } from './field-examples';
import { interactionProps, type RuntimeVariant } from './variant-grid';

type Family = 'Input' | 'Inline Input' | 'Field' | 'Textarea' | 'Character Count';

const fieldSize = (value: string | undefined): '400' | '500' | '600' =>
  value === '400' || value === '500' ? value : '600';
const inlineSize = (value: string | undefined): '400' | '500' | '600' | '700' | '800' | '900' =>
  value === '400' || value === '500' || value === '600' || value === '700' || value === '800'
    ? value
    : '900';

export function renderFieldVariant(name: Family, variant: RuntimeVariant): ReactElement {
  const size = fieldSize(variant.Size);
  const disabled = variant.State === 'Disabled';
  const invalid = variant['Semantic State'] === 'Error';
  const filled = variant['Is Filled'] === 'True';
  const interaction = interactionProps(variant);

  switch (name) {
    case 'Input':
      return (
        <Input.Root
          size={size}
          invalid={invalid}
          {...interaction}
          aria-label="Input"
          disabled={disabled}
          placeholder="Placeholder"
          defaultValue={filled ? 'Value' : undefined}
        />
      );
    case 'Inline Input':
      return (
        <InlineInput.Root
          size={inlineSize(variant.Size)}
          aria-label={variant['Is Multiline'] === 'True' ? 'Inline multiline' : 'Inline input'}
          disabled={disabled}
          aria-invalid={invalid}
          placeholder="Placeholder"
          defaultValue={filled ? 'Value' : undefined}
          {...interaction}
        />
      );
    case 'Field':
      return (
        <Field.Root size={size} disabled={disabled} error={invalid} {...interaction}>
          <Field.Label>Label</Field.Label>
          <Field.Control>
            <Input.Root placeholder="Placeholder" defaultValue={filled ? 'Value' : undefined} />
          </Field.Control>
          {invalid && <Field.SupportingStart>Error</Field.SupportingStart>}
        </Field.Root>
      );
    case 'Textarea':
      return (
        <Textarea.Root
          size={size}
          aria-label="Textarea"
          disabled={disabled}
          aria-invalid={invalid}
          placeholder="Placeholder"
          defaultValue={filled ? 'Value' : undefined}
          {...interaction}
        />
      );
    case 'Character Count':
      return <CharacterCount count={0} total={1000} error={invalid} />;
    default:
      throw new Error(`Unsupported field family: ${name}`);
  }
}

export function renderFieldOptions(name: Family): ReactElement {
  switch (name) {
    case 'Input':
      return (
        <Box display="grid" gap={16} maxWidth={360}>
          <Input.Root
            size="600"
            aria-label="Price in dollars"
            inputMode="decimal"
            placeholder="0.00"
          >
            <Input.AddonStart>$</Input.AddonStart>

            <Input.AddonEnd>USD</Input.AddonEnd>
          </Input.Root>
          <Field.Root size="600">
            <Field.Control>
              <Input.Root aria-label="Filter items" placeholder="Filter items">
                {clearAction('Clear filter')}
              </Input.Root>
            </Field.Control>
          </Field.Root>
        </Box>
      );
    case 'Inline Input':
      return (
        <InlineInput.Root
          size="900"
          aria-label="Price"
          placeholder="Price"
          defaultValue="5235235235"
        >
          <InlineInput.AddonStart>$</InlineInput.AddonStart>

          <InlineInput.AddonEnd>USD</InlineInput.AddonEnd>
        </InlineInput.Root>
      );
    case 'Field':
      return (
        <Field.Root size="600">
          <Field.LabelRow>
            <Field.Label>Message</Field.Label>
            <Field.LabelEnd>Optional</Field.LabelEnd>
          </Field.LabelRow>
          <Field.Control>
            <Input.Root placeholder="Enter a message" defaultValue="Hello" maxLength={100} />
          </Field.Control>
          <Field.Supporting>
            <Field.SupportingStart>Keep it concise</Field.SupportingStart>
            <Field.SupportingEnd>
              <CharacterCount />
            </Field.SupportingEnd>
          </Field.Supporting>
        </Field.Root>
      );
    default:
      return renderFieldVariant(name, {});
  }
}
