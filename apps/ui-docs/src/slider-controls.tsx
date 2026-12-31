import { Input, Typography } from '@sambl/ui';
import { useId } from 'react';

export function resetThumbs(current: Record<string, string>) {
  const { value, defaultValue, ...range } = current;
  return range;
}

export function SliderControls({
  example,
  inputs,
  values,
  change,
}: {
  example: string;
  inputs: Record<string, string>;
  values?: readonly number[];
  change: (key: string, value: string) => void;
}) {
  const id = useId();
  const choice = example === 'controlled' ? 'value' : 'defaultValue';
  return (
    <fieldset className="ui-parts">
      <legend>
        <Typography preset="compact.200.accent">Range and thumbs</Typography>
      </legend>
      <div className="ui-slider-settings">
        {['min', 'max', 'step', choice].map((key) => (
          <div className="ui-media-field" key={key}>
            <Typography as="label" htmlFor={`${id}-${key}`} preset="compact.200.accent">
              {key === 'defaultValue' ? 'Default value' : key[0].toUpperCase() + key.slice(1)}
            </Typography>
            <Input.Root
              size="400"
              className="ui-media-input"
              id={`${id}-${key}`}
              {...(key === choice
                ? {
                    type: 'text',
                    placeholder: values?.join(', '),
                    'aria-describedby': id,
                  }
                : {
                    type: 'number',
                    step: 'any',
                    placeholder: { min: '0', max: '100', step: '1' }[key],
                  })}
              value={inputs[key] ?? ''}
              onChange={(event) => change(key, event.currentTarget.value)}
            />
          </div>
        ))}
      </div>
      <Typography as="p" id={id} preset="text.200.default">
        Enter one value per thumb in ascending order, separated by commas.
      </Typography>
    </fieldset>
  );
}
