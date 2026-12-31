import { controlledText } from './ui-code-editors';
import { UiCodeSelectionError } from './ui-code-errors';
import { eyePath, eyeSlashPath } from './ui-code-field-icons';

const captions: Record<string, string> = {
  password: 'Password',
  search: 'Find a project',
  phone: 'Phone number',
  textarea: 'Notes',
  inline: 'Reference',
  masked: 'Access code',
  unit: 'Temperature in degrees Celsius',
};

function fieldControlParts(example = '') {
  if (example === 'textarea') return ['Textarea.AddonStart', 'Textarea.AddonEnd'];
  if (example === 'inline') return ['InlineInput.AddonStart', 'InlineInput.AddonEnd'];
  if (example === 'password') return ['Input.AddonStart'];
  if (example === 'search') return ['Input.AddonEnd'];
  return ['Input.AddonStart', 'Input.AddonEnd'];
}

export function fieldPartOptions(example = '') {
  return [
    'LabelEnd',
    ...(['phone', 'validation'].includes(example) ? [] : ['SupportingStart']),
    'SupportingEnd',
    ...(['password', 'search', 'textarea'].includes(example) ? [] : ['ClearTrigger']),
    ...fieldControlParts(example),
  ];
}

type Selection = {
  parts: readonly string[];
  inputs: Record<string, string>;
  props: Record<string, string>;
  size?: string;
};

function options(selection?: Selection) {
  const show = (key: string) =>
    selection ? selection.parts.includes(key) : `fieldOptions[${JSON.stringify(key)}]`;
  return {
    show,
    label: selection ? selection.inputs.label !== 'false' : 'fieldOptions.label !== false',
    loading: selection ? selection.inputs.loading === 'true' : 'fieldOptions.loading',
    error: selection
      ? selection.props.error === 'true' || selection.props.invalid === 'true'
      : '(rootProps.error === true || rootProps.invalid === true)',
    disabled: selection
      ? selection.props.disabled === 'true' || selection.props.readOnly === 'true'
      : 'rootProps.disabled === true || rootProps.readOnly === true',
    buttonSize: selection
      ? JSON.stringify(
          ({ '400': '100', '500': '150' } as Record<string, string>)[selection.size ?? ''] ?? '200',
        )
      : '{rootProps.size === "400" ? "100" : rootProps.size === "500" ? "150" : "200"}',
  };
}
type Options = ReturnType<typeof options>;

// Generate only selected JSX for the caller. The compiled playground keeps the same
// structure and evaluates the toggles at runtime, without a module per permutation.
function optional(enabled: boolean | string, jsx: string) {
  if (typeof enabled === 'string') return `{${enabled} && (${jsx})}`;
  return enabled ? jsx : '';
}

function flag(name: string, enabled: boolean | string) {
  if (typeof enabled === 'string') return ` ${name}={${enabled}}`;
  return enabled ? ` ${name}` : '';
}

function passwordAction({ disabled, buttonSize }: Options) {
  return `<Input.AddonEnd>
          <Button.Root${flag('disabled', disabled)}
            type="button"
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            onClick={() => setVisible((current) => !current)}
            size=${buttonSize}
            variant="secondary"
            intent="neutral"
          >
            <Button.Icon viewBox="0 0 24 24" aria-hidden="true">
              <path fillRule="evenodd" clipRule="evenodd" fill="currentColor"
                d={visible ? '${eyeSlashPath}' : '${eyePath}'} />
            </Button.Icon>
          </Button.Root>
        </Input.AddonEnd>`;
}

const searchIcon = `<Input.AddonStart>
          <Icon color="colors.content.neutral-tertiary" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="m15 15 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </Icon>
        </Input.AddonStart>`;

const inputProps: Record<string, string> = {
  password: `type={visible ? 'text' : 'password'} autoComplete="current-password" placeholder="Password"`,
  search: 'type="search" name="query" placeholder="Search"',
  phone:
    'type="tel" name="phone" inputMode="tel" autoComplete="tel" mask="+9 999 999 99 99" placeholder="+9 999 999 99 99"',
  masked: 'mask="AA-9999" placeholder="AA-9999" value={value} onValueChange={setValue}',
  unit: `mask={{ style: 'unit', unit: 'celsius' }} locale="en-US" placeholder="0" inputMode="decimal"`,
  controlled: controlledText,
  validation: controlledText,
};

function clearAction(example: string, settings: Options) {
  const action = `<Field.ClearTrigger asChild>
          <Button.Root size="200" variant="secondary" intent="neutral" type="button" aria-label="Clear input">
            <Button.Icon><CloseIcon aria-hidden="true" /></Button.Icon>
          </Button.Root>
        </Field.ClearTrigger>`;
  return example === 'password' || example === 'search'
    ? action
    : optional(settings.show('ClearTrigger'), action);
}

function fieldControl(example: string, settings: Options, caption: string) {
  const { label, show, loading } = settings;
  const count = show('SupportingEnd');
  const name =
    typeof label === 'string'
      ? ` aria-label={${label} ? undefined : "${caption}"}`
      : label
        ? ''
        : ` aria-label="${caption}"`;
  const limit =
    typeof count === 'string'
      ? ` maxLength={${count} ? 32 : undefined}`
      : count
        ? ' maxLength={32}'
        : '';
  const attrs = name + limit;
  if (example === 'textarea')
    return `<Textarea.Root${attrs} rows={1} maxRows={5} placeholder="Project notes" ${controlledText}>
      ${optional(show('Textarea.AddonStart'), '<Textarea.AddonStart>Notes</Textarea.AddonStart>')}
      ${optional(show('Textarea.AddonEnd'), '<Textarea.AddonEnd>Draft</Textarea.AddonEnd>')}
    </Textarea.Root>`;
  const clear = clearAction(example, settings);
  if (example === 'inline')
    return `<InlineInput.Root${attrs} ${controlledText}>
    ${optional(show('InlineInput.AddonStart'), '<InlineInput.AddonStart>#</InlineInput.AddonStart>')}
    ${optional(show('InlineInput.AddonEnd'), '<InlineInput.AddonEnd>ref</InlineInput.AddonEnd>')}
    ${clear}
    </InlineInput.Root>`;
  const children = [
    example === 'search'
      ? searchIcon
      : optional(
          show('Input.AddonStart'),
          example === 'unit' ? '<Input.AddonStart />' : '<Input.AddonStart>#</Input.AddonStart>',
        ),
    example === 'password'
      ? passwordAction(settings)
      : optional(
          show('Input.AddonEnd'),
          example === 'search'
            ? '<Input.AddonEnd>Projects</Input.AddonEnd>'
            : example === 'unit'
              ? '<Input.AddonEnd />'
              : '<Input.AddonEnd>.app</Input.AddonEnd>',
        ),
    clear,
  ].filter(Boolean);
  return `<Input.Root${attrs}${example === 'search' ? flag('loading', loading) : ''} ${inputProps[example] ?? 'placeholder="Enter a value"'}>
        ${children.join('\n        ')}
      </Input.Root>`;
}

function supportingMessage(example: string, error: boolean | string) {
  const description =
    example === 'unit'
      ? 'Enter the room temperature.'
      : example === 'phone'
        ? 'Include your country code.'
        : 'Visible to your team.';
  if (typeof error === 'string') return `{${error} ? 'Check this value.' : '${description}'}`;
  return error ? 'Check this value.' : description;
}

function supporting(example: string, settings: Options) {
  const { error } = settings;
  const start =
    example === 'phone' ||
    example === 'validation' ||
    (typeof error === 'string'
      ? `(${error} || ${settings.show('SupportingStart')})`
      : error || settings.show('SupportingStart'));
  const end = settings.show('SupportingEnd');
  const message =
    example === 'validation'
      ? "{({ error }) => error instanceof Error ? error.message : 'Visible to your team.'}"
      : supportingMessage(example, error);
  const row = [
    optional(start, `<Field.SupportingStart>${message}</Field.SupportingStart>`),
    optional(end, '<Field.SupportingEnd><CharacterCount /></Field.SupportingEnd>'),
  ].filter(Boolean);
  const visible = typeof start === 'string' ? `(${start} || ${end})` : start || end;
  return optional(visible, `<Field.Supporting>${row.join('\n        ')}</Field.Supporting>`);
}

function renderField(example: string, attrs: string, selection?: Selection) {
  const settings = options(selection);
  const caption = captions[example] ?? 'Project name';
  const family =
    example === 'textarea' ? 'Textarea' : example === 'inline' ? 'InlineInput' : 'Input';
  const hasClear =
    example !== 'textarea' &&
    (example === 'password' || example === 'search' || settings.show('ClearTrigger'));
  const imports = [
    hasClear && 'Button',
    settings.show('SupportingEnd') && 'CharacterCount',
    'Field',
    example === 'search' && 'Icon',
    family,
  ].filter(Boolean);
  const state =
    example === 'password'
      ? 'const [visible, setVisible] = useState(false);'
      : example === 'validation'
        ? "const [value, setValue] = useState('go');\n  const error = value.trim().length < 3 ? new Error('Use at least three characters.') : null;"
        : ['controlled', 'inline', 'textarea', 'masked'].includes(example)
          ? "const [value, setValue] = useState('');"
          : '';
  const label = optional(
    settings.label,
    `<Field.LabelRow>
      <Field.Label>${caption}</Field.Label>
      ${optional(settings.show('LabelEnd'), '<Field.LabelEnd>Details</Field.LabelEnd>')}
    </Field.LabelRow>`,
  );
  const jsx = `<Field.Root${attrs}${example === 'validation' ? ' error={error}' : ''}>
    ${label}
    <Field.Control>
      ${fieldControl(example, settings, caption)}
    </Field.Control>
    ${supporting(example, settings)}
  </Field.Root>`;
  const header = `import { ${imports.join(', ')} } from '@sambl/ui';`;
  const icons = hasClear ? "import { CloseIcon } from '@sambl/icons';\n" : '';
  if (!state) return `${icons}${header}\n\n${jsx};`;
  return `import { useState } from 'react';
${icons}${header}

function Example() {
  ${state}
  return (
    ${jsx}
  );
}

<Example />;`;
}

export function renderFieldTemplate(attrs: string, selection: Selection) {
  const { inputs, props, parts } = selection;
  const example = inputs.example ?? '';
  if (example === 'validation' && (props.error || props.invalid))
    throw new UiCodeSelectionError(
      'The validation example owns error. Reset Error or choose a different example.',
    );
  if (inputs.label === 'false' && parts.includes('LabelEnd'))
    throw new UiCodeSelectionError('LabelEnd requires a visible label.');
  return renderField(example, attrs, selection);
}

export function renderFieldPreview(example = '') {
  return renderField(example, '');
}
