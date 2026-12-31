import { UiCodeSelectionError } from './ui-code-errors';

export const sliderInputKeys = ['min', 'max', 'step', 'value', 'defaultValue'];

function decimal(key: string, raw: string) {
  const value = Number(raw);
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw.trim()) || !Number.isFinite(value))
    throw new UiCodeSelectionError(`Enter a finite number for ${key}.`);
  return value;
}

function onStep(value: number, min: number, step: number) {
  const offset = value - min;
  const distance = Math.abs(offset - Math.round(offset / step) * step);
  return distance <= Number.EPSILON * 8 * Math.max(Math.abs(value), Math.abs(min), step);
}

export function sliderSettings(inputs: Record<string, string>) {
  const min = decimal('min', inputs.min ?? '0');
  const max = decimal('max', inputs.max ?? '100');
  const step = decimal('step', inputs.step ?? '1');
  if (min >= max || !Number.isFinite(max - min))
    throw new UiCodeSelectionError('Max must exceed min.');
  if (step <= 0 || step > max - min)
    throw new UiCodeSelectionError('Step must be positive and fit the range.');
  const controlled = inputs.example === 'controlled' || inputs.value !== undefined;
  if (controlled && inputs.defaultValue !== undefined)
    throw new UiCodeSelectionError('Choose either value or defaultValue.');
  const raw = inputs.value ?? inputs.defaultValue;
  const fallback = inputs.example === 'range' ? [0.25, 0.75] : [0.5];
  const steps = (max - min) / step;
  if (!Number.isSafeInteger(Math.ceil(steps)) || min + step === min)
    throw new UiCodeSelectionError('Step is too small for this range.');
  const last = Math.floor(steps + steps * Number.EPSILON * 4);
  const at = (portion: number) => {
    const index = Math.min(last, Math.round(steps * portion));
    const point = min + index * step;
    return Math.min(max, Math.max(min, Number(point.toPrecision(15))));
  };
  const values =
    raw === undefined ? fallback.map(at) : raw.split(',').map((v) => decimal('slider value', v));
  if (values.some((v, i) => v < min || v > max || (i > 0 && values[i - 1] > v)))
    throw new UiCodeSelectionError('Enter thumb values in ascending order between min and max.');
  if (raw !== undefined && values.some((v) => !onStep(v, min, step)))
    throw new UiCodeSelectionError('Each thumb must start at min plus a whole number of steps.');
  if (inputs.example === 'range' && values.length < 2)
    throw new UiCodeSelectionError('A range needs at least two thumb values.');
  const labels =
    values.length === 1 ? ['Example slider'] : values.map((_, i) => `Range handle ${i + 1}`);
  const markers = [...new Set([min, at(0.5), max])];
  return { min, max, step, values, labels, markers, controlled };
}

export function sliderTemplate(
  attrs: string,
  inputs: Record<string, string>,
  parts: readonly string[],
  preview = false,
) {
  const { controlled, ...settings } = sliderSettings(inputs);
  const header = [
    parts.includes('Label') &&
      "<Slider.Label>{values.length > 1 ? 'Range' : 'Volume'}</Slider.Label>",
    parts.includes('ValueText') && '<Slider.ValueText />',
  ].filter(Boolean);
  const showMarkers = parts.includes('MarkerGroup');
  const value = controlled
    ? 'value={value} onValueChange={({ value }) => setValue(value)}'
    : 'defaultValue={values}';
  const options = preview
    ? 'sliderOptions'
    : JSON.stringify({ ...settings, markers: showMarkers ? settings.markers : undefined });
  return `import { Slider${header.length ? ', Flex' : ''} } from '@sambl/ui';
${controlled ? "import { useState } from 'react';\n" : ''}
function Example() {
  const { min, max, step, labels, values${showMarkers ? ', markers' : ''} } = ${options};
  ${controlled ? 'const [value, setValue] = useState(values);' : ''}
  return (
    <Slider.Root${attrs} width="min(100%, 320px)" min={min} max={max} step={step} ${value} aria-label={labels}>
      ${header.length ? `<Flex alignItems="center" justifyContent="space-between" gap="12px" marginBottom="8px">${header.join('')}</Flex>` : ''}
      <Slider.Control>
        <Slider.Track><Slider.Range /></Slider.Track>
        {labels.map((label, index) => (
          <Slider.Thumb key={label} index={index}><Slider.HiddenInput /></Slider.Thumb>
        ))}
      </Slider.Control>
      ${showMarkers ? '<Slider.MarkerGroup>{markers.map((mark) => <Slider.Marker key={mark} value={mark}>{mark}</Slider.Marker>)}</Slider.MarkerGroup>' : ''}
    </Slider.Root>
  );
}

<Example />;`;
}
