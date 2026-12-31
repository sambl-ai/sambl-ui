import { fieldPartOptions } from '@sambl/token-contract/ui-code';
import { Flex, Typography } from '@sambl/ui';
import { PartControl } from './reference-controls';

export function FieldParts({
  example,
  parts,
  setParts,
  options,
  error,
  setOption,
}: {
  example: string;
  parts: string[];
  setParts: (next: string[]) => void;
  options: Record<string, string>;
  error: boolean;
  setOption: (key: string, value: string) => void;
}) {
  const label = options.label !== 'false';
  const available = fieldPartOptions(example).filter(
    (part) => !error || part !== 'SupportingStart',
  );
  const field = available.filter((part) => !part.includes('.') && (label || part !== 'LabelEnd'));
  const control = available.filter((part) => part.includes('.'));
  const toggle = (part: string) => (
    <PartControl
      key={part}
      part={part.split('.').at(-1) ?? part}
      checked={parts.includes(part)}
      onChange={(checked) => setParts(checked ? [...parts, part] : parts.filter((p) => p !== part))}
    />
  );
  return (
    <>
      <Flex as="fieldset" flexDirection="column" gap="12px" className="ui-parts">
        <legend>
          <Typography preset="compact.200.accent">Field parts</Typography>
        </legend>
        <PartControl
          part="Label"
          checked={label}
          onChange={(checked) => {
            if (!checked) setParts(parts.filter((p) => p !== 'LabelEnd'));
            setOption('label', checked ? '' : 'false');
          }}
        />
        {field.map(toggle)}
      </Flex>
      {control.length > 0 && (
        <Flex as="fieldset" flexDirection="column" gap="12px" className="ui-parts">
          <legend>
            <Typography preset="compact.200.accent">Control parts</Typography>
          </legend>
          {control.map(toggle)}
          {example === 'search' && (
            <PartControl
              part="Loading"
              checked={options.loading === 'true'}
              onChange={(checked) => setOption('loading', checked ? 'true' : '')}
            />
          )}
        </Flex>
      )}
    </>
  );
}
