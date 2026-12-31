import type { UiCodeComponentReference } from '@sambl/token-contract/ui-code';
import { Flex, Typography } from '@sambl/ui';
import { MediaControl, OptionControl, PartControl } from './reference-controls';
import { titleCase } from './reference-format';
import { availablePartProps } from './reference-options';

function propLabel(part: string, key: string, example: string) {
  if (key === 'alignSelf') return `${part} alignment`;
  if (key === 'symbolPlacement')
    return example.startsWith('currency') ? 'Currency position' : 'Unit position';
  if (key === 'showMask') return 'Show mask';
  if (key === 'maxRows') return 'Max rows';
  if (key === 'openDelay') return 'Open delay (ms)';
  if (part === 'Center' && key === 'variant') return 'Title style';
  if (part === 'Control' || part === 'Root')
    return titleCase(key.replace('aria-', '').replace('readOnly', 'read only'));
  return `${part} ${key}`;
}
export function PropControls({
  component,
  example,
  compared,
  parts,
  props,
  partProps,
  setPublicProp,
  setPartProp,
}: {
  component: UiCodeComponentReference;
  example: string;
  compared: string[];
  parts: string[];
  props: Record<string, string>;
  partProps: Record<string, Record<string, string>>;
  setPublicProp: (key: string, value: string) => void;
  setPartProp: (part: string, key: string, value: string) => void;
}) {
  const definitions = { Root: component.publicProps ?? {}, ...availablePartProps(component) };
  const rows = Object.entries(definitions).flatMap(([part, fields]) =>
    Object.entries(fields).map(([key, definition]) => ({
      key: `${part}.${key}`,
      partPreset: part !== 'Root' && key === 'preset',
      label: propLabel(part, key, example),
      definition,
      value: (part === 'Root' ? props[key] : partProps[part]?.[key]) ?? '',
      change: (value: string) =>
        part === 'Root' ? setPublicProp(key, value) : setPartProp(part, key, value),
    })),
  );
  const common = rows.filter(
    (row) =>
      !(parts.includes('Icon') && row.partPreset) &&
      row.key !== 'Root.autoResize' &&
      (row.key !== 'Root.showMask' || example === 'masked') &&
      !(
        row.key === 'Root.symbolPlacement' &&
        !['unit', 'currency', 'unit-render-props', 'currency-render-props'].includes(example)
      ) &&
      (!row.key.endsWith('.alignSelf') ||
        parts.includes(row.key.split('.')[0]) ||
        (example === 'addon' && row.key === 'AddonEnd.alignSelf')) &&
      !((example === 'fixed' || example === 'unlimited') && row.key === 'Root.maxRows'),
  );
  const flags = common.filter(
    (row) =>
      row.definition.type === 'boolean' &&
      !(component.name === 'field' && row.key === 'Root.invalid' && component.publicProps?.error) &&
      !(example === 'validation' && ['Root.invalid', 'Root.error'].includes(row.key)),
  );
  return (
    <>
      {common
        .filter((row) => row.definition.type === 'number')
        .map((row) => (
          <MediaControl
            key={row.key}
            numeric
            min={component.name === 'textarea' ? 1 : 0}
            placeholder={
              component.name === 'textarea'
                ? row.key === 'Root.rows' && example !== 'fixed'
                  ? '1'
                  : '5'
                : undefined
            }
            label={row.label}
            value={row.value}
            onChange={row.change}
          />
        ))}
      {common
        .filter(
          (row) => !row.definition.type && !compared.some((axis) => row.key === `Root.${axis}`),
        )
        .map((row) => (
          <OptionControl
            key={row.key}
            label={row.label}
            defaultValue={
              component.name === 'chips' && row.key === 'Root.layout' ? 'wrap' : undefined
            }
            labels={
              row.key === 'Root.symbolPlacement'
                ? {
                    '': 'Automatic',
                    start: 'AddonStart',
                    end: 'AddonEnd',
                    inline: 'Inside value',
                  }
                : row.key.endsWith('.alignSelf')
                  ? {
                      '': 'Top',
                      center: 'Center',
                      'flex-end': 'Bottom',
                    }
                  : undefined
            }
            defaultLabel={row.partPreset ? 'Use recipe' : undefined}
            required={row.key === 'Root.preset'}
            custom={row.definition.acceptsCustom}
            value={row.value}
            values={
              row.key.endsWith('.alignSelf')
                ? row.definition.values.filter((v) => v !== 'flex-start')
                : row.definition.values
            }
            onChange={row.change}
          />
        ))}
      {flags.length > 0 && (
        <Flex as="fieldset" flexDirection="column" gap="12px" className="ui-parts">
          <legend>
            <Typography preset="compact.200.accent">States</Typography>
          </legend>
          {flags.map((row) => (
            <PartControl
              key={row.key}
              part={row.label}
              checked={row.value === 'true'}
              onChange={(checked) => row.change(checked ? 'true' : '')}
            />
          ))}
        </Flex>
      )}
    </>
  );
}
