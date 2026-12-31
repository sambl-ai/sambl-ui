import type { UiCodeComponentReference } from '@sambl/token-contract/ui-code';
import type { Dispatch, SetStateAction } from 'react';
import { OptionControl } from './reference-controls';
import { titleCase } from './reference-format';
import { loaderTones, validDimensions } from './reference-options';

type Values = Record<string, string>;
export function DimensionControls({
  component,
  defaults,
  selectedDimensions,
  compared,
  size,
  setSize,
  setDimensions,
}: {
  component: UiCodeComponentReference;
  defaults: Values;
  selectedDimensions: Values;
  compared: string[];
  size: string;
  setSize: (v: string) => void;
  setDimensions: Dispatch<SetStateAction<Values>>;
}) {
  const tones =
    component.name === 'loader'
      ? loaderTones(component, selectedDimensions.variant ?? defaults.variant)
      : undefined;

  return (
    <>
      {!compared.includes('size') && component.sizes.length > 0 && (
        <OptionControl
          label="Size"
          value={size}
          values={component.sizes}
          onChange={setSize}
          defaultValue={defaults.size}
        />
      )}
      {component.dimensionOrder
        .filter((axis) => !compared.includes(axis))
        .map((axis) => (
          <OptionControl
            key={axis}
            label={titleCase(axis)}
            value={selectedDimensions[axis] ?? ''}
            values={axis === 'tone' && tones ? tones : (component.dimensionValues[axis] ?? [])}
            required={axis === 'tone' && tones && !tones.includes(defaults.tone)}
            defaultValue={defaults[axis]}
            onChange={(value) =>
              setDimensions((current) => {
                const next = { ...current };
                if (value) next[axis] = value;
                else delete next[axis];
                return validDimensions(component, next, defaults);
              })
            }
          />
        ))}
    </>
  );
}
