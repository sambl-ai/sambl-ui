import { ChevronRightIcon, PlusIcon } from '@sambl/icons';
import { Cell, Checkbox, List, RichIcon } from '@sambl/ui';
import type { ReactNode } from 'react';
import type { RuntimeVariant } from './variant-grid';

const scales = {
  '300': { icon: 20, richIcon: '400' },
  '400': { icon: 24, richIcon: '400' },
  '500': { icon: 24, richIcon: '500' },
  '600': { icon: 24, richIcon: '600' },
} as const;

function addonScale(size: string | undefined) {
  switch (size) {
    case '300':
      return scales['300'];
    case '400':
      return scales['400'];
    case '500':
      return scales['500'];
    default:
      return scales['600'];
  }
}

function richPlus(size: '300' | '400' | '500' | '600') {
  return (
    <RichIcon.Root size={size} aria-hidden="true">
      <RichIcon.MaskedContent>
        <RichIcon.Graphic>
          <PlusIcon />
        </RichIcon.Graphic>
      </RichIcon.MaskedContent>
    </RichIcon.Root>
  );
}

function leadingAddon(variant: RuntimeVariant, showOptions = false) {
  const size =
    variant.Size === '300' || variant.Size === '400' || variant.Size === '500'
      ? variant.Size
      : '600';
  const scale = addonScale(size);
  return (
    <Cell.Addon>
      {showOptions ? (
        <Checkbox.Root size={size === '300' ? '400' : size} aria-label="Select item">
          <Checkbox.Control />
        </Checkbox.Root>
      ) : (
        richPlus(scale.richIcon)
      )}
    </Cell.Addon>
  );
}

function trailingAddon(variant: RuntimeVariant, showOptions = false) {
  const size =
    variant.Size === '300' || variant.Size === '400' || variant.Size === '500'
      ? variant.Size
      : '600';
  const scale = addonScale(size);
  return (
    <Cell.Addon>
      {showOptions ? (
        richPlus(scale.richIcon)
      ) : (
        <ChevronRightIcon size={scale.icon} aria-hidden="true" />
      )}
    </Cell.Addon>
  );
}

const listItem = (size: '400' | '500' | '600', title: ReactNode, value?: ReactNode) => (
  <List.Item size={size}>
    <List.Item.TitleContent>
      <List.Item.Title>{title}</List.Item.Title>
    </List.Item.TitleContent>
    {value === undefined ? null : (
      <List.Item.ValueContent>
        <List.Item.Value>{value}</List.Item.Value>
      </List.Item.ValueContent>
    )}
  </List.Item>
);

export function listItemPreview(variant: RuntimeVariant, showOptions = false) {
  const size = variant.Size === '400' || variant.Size === '500' ? variant.Size : '600';
  return (
    <List.Root size={size === '400' ? '500' : size}>
      <List.Item size={size}>
        <List.Item.TitleContent>
          {showOptions ? <PlusIcon size={16} aria-hidden="true" /> : null}
          <List.Item.Title>Title</List.Item.Title>
        </List.Item.TitleContent>
        <List.Item.ValueContent>
          <List.Item.Value>Value</List.Item.Value>
        </List.Item.ValueContent>
      </List.Item>
    </List.Root>
  );
}

export function listPreview(variant: RuntimeVariant, hasSubtitle = true) {
  const size = variant.Size === '500' ? '500' : '600';
  const subtitleSize = size === '600' ? '500' : '400';
  return (
    <List.Root size={size}>
      {listItem(size, 'Title', 'Value')}
      {hasSubtitle ? listItem(subtitleSize, 'Title', 'Value') : null}
    </List.Root>
  );
}

export function cellPreview(variant: RuntimeVariant, showOptions = false) {
  const layout = variant.Size === 'Medium' ? 'md' : 'lg';
  const addon =
    variant['Addon Size'] === 'Small'
      ? 'small'
      : variant['Addon Size'] === 'Medium'
        ? 'medium'
        : 'large';
  const numericSize = addon === 'large' ? '600' : addon === 'medium' ? '500' : '400';
  const custom = variant.Variant === 'Custom';
  return (
    <Cell.Root size={layout}>
      {leadingAddon({ Size: numericSize }, showOptions)}
      <Cell.Content>
        {custom ? (
          <span>Custom content</span>
        ) : (
          listPreview({ Size: layout === 'lg' ? '600' : '500' })
        )}
      </Cell.Content>
      {trailingAddon({ Size: numericSize })}
    </Cell.Root>
  );
}
