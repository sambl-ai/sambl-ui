import { OptionControl } from './reference-controls';
import { defaultUnit } from './reference-options';

export function UnitControls({
  initial,
  inputs,
  change,
}: {
  initial: string;
  inputs: Record<string, string>;
  change: (key: string, value: string) => void;
}) {
  const [unit, per = ''] = (inputs.unit ?? initial).split('-per-');
  const units = Intl.supportedValuesOf('unit');
  const update = (base: string, divider: string) =>
    change('unit', divider ? `${base}-per-${divider}` : base);
  return (
    <>
      <OptionControl
        label="Unit"
        required
        value={unit}
        values={units}
        onChange={(base) => update(base, per)}
      />
      <OptionControl
        label="Per"
        defaultLabel="No denominator"
        value={per}
        values={units}
        onChange={(divider) => update(unit, divider)}
      />
      <OptionControl
        label="Unit spelling"
        required
        value={inputs.unitDisplay ?? 'short'}
        values={['short', 'long', 'narrow']}
        onChange={(unitDisplay) => change('unitDisplay', unitDisplay)}
      />
    </>
  );
}

export function CurrencyControls({
  inputs,
  change,
}: {
  inputs: Record<string, string>;
  change: (key: string, value: string) => void;
}) {
  return (
    <>
      <OptionControl
        label="Currency"
        required
        value={inputs.currency ?? 'USD'}
        values={Intl.supportedValuesOf('currency')}
        onChange={(currency) => change('currency', currency)}
      />
      <OptionControl
        label="Currency display"
        required
        value={inputs.currencyDisplay ?? 'symbol'}
        values={['symbol', 'narrowSymbol', 'code', 'name']}
        onChange={(currencyDisplay) => change('currencyDisplay', currencyDisplay)}
      />
    </>
  );
}

export function IntlControls({
  name,
  example,
  inputs,
  change,
}: {
  name: string;
  example: string;
  inputs: Record<string, string>;
  change: (key: string, value: string) => void;
}) {
  if (!['input', 'inline-input', 'textarea'].includes(name)) return null;
  if (['unit', 'unit-render-props'].includes(example))
    return <UnitControls initial={defaultUnit(name, example)} inputs={inputs} change={change} />;
  if (['currency', 'currency-render-props'].includes(example))
    return <CurrencyControls inputs={inputs} change={change} />;
  return null;
}
