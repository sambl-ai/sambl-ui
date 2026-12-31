import type { ReactNode } from 'react';
import { createSamblElement } from './create-sambl-element';
import { useFieldValue } from './field-value-context';
import type { SamblElementProps } from './style-props.types';

const Trigger = createSamblElement('button');

export type FieldClearTriggerProps = Omit<SamblElementProps<'button'>, 'children'> & {
  /** Pass text or an icon with an accessible name. Use asChild to supply a button. */
  children: ReactNode;
  /** By default the action appears when the editable control has a value. */
  visible?: boolean;
};

const plainButton = {
  background: 'transparent',
  border: 0,
  padding: 0,
  minHeight: '24px',
  color: 'inherit',
  cursor: 'pointer',
} as const;

/** Supply text or an icon, or pass asChild to use your own button. */
export function ClearTrigger({
  visible,
  onClick,
  type = 'button',
  ...props
}: FieldClearTriggerProps) {
  const field = useFieldValue();
  if (!field || field.context.disabled || field.context.readOnly) return null;
  if (!(visible ?? Boolean(field.context.value))) return null;
  return (
    <Trigger
      {...(props.asChild || props.as ? {} : plainButton)}
      {...props}
      type={type}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented && !props.disabled) field.clear();
      }}
    />
  );
}
