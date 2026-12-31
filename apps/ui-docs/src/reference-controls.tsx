import { CheckIcon, ChevronDownIcon } from '@sambl/icons';
import { compatibleUiParts } from '@sambl/token-contract/ui-code';
import { Button, Checkbox, createListCollection, Flex, Input, Select, Typography } from '@sambl/ui';
import { useId, useMemo } from 'react';

export function OptionControl({
  label,
  value,
  values,
  labels,
  onChange,
  custom,
  required,
  defaultValue,
  defaultLabel,
}: {
  label: string;
  value: string;
  values: readonly string[];
  labels?: Readonly<Record<string, string>>;
  onChange: (value: string) => void;
  custom?: boolean;
  required?: boolean;
  defaultLabel?: string;
  defaultValue?: string;
}) {
  const collection = useMemo(
    () =>
      createListCollection({
        items: (required ? values : ['', ...values]).map((raw) => ({
          label:
            labels?.[raw] ||
            raw ||
            defaultLabel ||
            (defaultValue ? `${defaultValue} · default` : 'Component default'),
          value: `option:${raw}`,
          raw,
        })),
      }),
    [values, labels, defaultValue, defaultLabel, required],
  );
  return (
    <Select.Root
      className="ui-choice"
      collection={collection}
      value={[`option:${value}`]}
      onValueChange={({ items }) => onChange(items[0]?.raw ?? '')}
      positioning={{ sameWidth: true }}
    >
      <Select.Label>
        <Typography preset="compact.200.accent">{label}</Typography>
      </Select.Label>
      <Select.Control>
        <Select.Trigger asChild>
          <Button.Root
            size="400"
            variant="secondary"
            intent="neutral"
            type="button"
            className="ui-choice-trigger"
          >
            <Button.Label>
              <Select.ValueText />
            </Button.Label>
            <Select.Indicator as={ChevronDownIcon} aria-hidden="true" size={16} />
          </Button.Root>
        </Select.Trigger>
      </Select.Control>
      <Select.HiddenSelect />
      <Select.Portal>
        <Select.Positioner
          role="region"
          aria-label={`${label} options`}
          className="ui-choice-position"
        >
          <Select.Content className="ui-choice-list">
            {collection.items.map((item) => (
              <Select.Item key={item.value} item={item} minHeight={36}>
                <Select.ItemText minWidth={0} whiteSpace="normal" overflowWrap="anywhere">
                  {item.label}
                </Select.ItemText>
                <Select.ItemIndicator aria-hidden="true" flexShrink={0}>
                  <CheckIcon size={16} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Positioner>
      </Select.Portal>
      {custom && <small>Custom object values require hand-authored component code.</small>}
    </Select.Root>
  );
}

export function MediaControl({
  numeric,
  min = 0,
  placeholder = '400',
  label,
  value,
  onChange,
}: {
  label: string;
  numeric?: boolean;
  min?: number;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="ui-media-field">
      <Typography as="label" htmlFor={id} preset="compact.200.accent">
        {label}
      </Typography>
      <Input.Root
        size="400"
        className="ui-media-input"
        id={id}
        {...(numeric ? { type: 'number', min, step: 1, max: 2147483647, placeholder } : {})}
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
    </div>
  );
}

export function PartControl({
  part,
  checked,
  onChange,
}: {
  part: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <Checkbox.Root
      display="flex"
      alignItems="center"
      gap="10px"
      checked={checked}
      onCheckedChange={(state) => onChange(state.checked === true)}
    >
      <Checkbox.Control>
        <Checkbox.Indicator />
      </Checkbox.Control>

      <Typography preset="text.250.default">{part}</Typography>
    </Checkbox.Root>
  );
}

export function OptionalParts({
  selectableParts,
  parts,
  setParts,
  name,
}: {
  selectableParts: string[];
  parts: string[];
  setParts: (parts: string[]) => void;
  name: string;
}) {
  return (
    <>
      {selectableParts.length ? (
        <fieldset className="ui-parts">
          <legend>
            <Typography preset="compact.200.accent">Optional parts</Typography>
          </legend>
          <Typography as="p" preset="text.200.default">
            {name === 'button' || name === 'flex-button'
              ? 'Use Icon alone for a named action. Choose a composition to include text.'
              : name === 'chips'
                ? 'Add an icon to every chip.'
                : 'Supply your own content inside the selected parts.'}
          </Typography>
          <Flex flexDirection="column" gap="14px">
            {selectableParts.map((part) => (
              <PartControl
                key={part}
                part={name === 'chips' && part === 'Item.Icon' ? 'Icon' : part}
                checked={parts.includes(part)}
                onChange={(checked) =>
                  setParts(
                    checked
                      ? [...parts.filter((p) => compatibleUiParts([p, part])), part]
                      : parts.filter((p) => p !== part),
                  )
                }
              />
            ))}
          </Flex>
        </fieldset>
      ) : null}
    </>
  );
}
