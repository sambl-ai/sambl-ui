import { Field as ArkField } from '@ark-ui/react/field';
import { useCallback, useRef } from 'react';
import { recipe as fieldRecipe } from '../generated/recipes/shared-field-shell';
import { createSamblElement } from './create-sambl-element';
import { ControlOverrides } from './field-control';
import { FieldValueContext, useFieldState } from './field-value-context';
import { RecipeScope } from './recipe-context';
import { useRootRecipe } from './recipe-parts';
import type { SamblElementProps } from './style-props.types';
import type { RecipeVariants } from './system.types';

const StyledFieldRoot = createSamblElement(ArkField.Root);

export type FieldRootProps = Omit<
  SamblElementProps<typeof ArkField.Root>,
  keyof RecipeVariants<'shared-field-shell'>
> &
  RecipeVariants<'shared-field-shell'> & {
    /** A truthy error marks the field invalid. Supporting parts receive the original value. */
    error?: unknown;
  };

export function FieldRoot({ error, invalid, ...props }: FieldRootProps) {
  const isInvalid = Boolean(error ?? invalid);
  const fieldElement = useRef<HTMLDivElement | null>(null);
  const value = useFieldState(fieldElement, error, isInvalid);
  const {
    nativeProps,
    slots: fieldSlots,
    variants,
  } = useRootRecipe('shared-field-shell', props, fieldRecipe);
  const native = nativeProps as SamblElementProps<typeof ArkField.Root>;
  const className = [fieldSlots.root, native.className].filter(Boolean).join(' ') || undefined;
  const { ref, onInput, onChange, ...fieldProps } = native;
  const setFieldRef = useCallback(
    (element: HTMLDivElement | null) => {
      fieldElement.current = element;
      if (typeof ref === 'function') ref(element);
      else if (ref) ref.current = element;
    },
    [ref],
  );
  return (
    <FieldValueContext value={value}>
      <RecipeScope name="shared-field-shell" slots={fieldSlots}>
        <ControlOverrides value={{ size: variants.size }}>
          <StyledFieldRoot
            {...fieldProps}
            invalid={isInvalid}
            ref={setFieldRef}
            onInput={(event) => {
              value.sync();
              onInput?.(event);
            }}
            onChange={(event) => {
              value.sync();
              onChange?.(event);
            }}
            className={className}
            data-sambl-root="shared-field-shell"
          />
        </ControlOverrides>
      </RecipeScope>
    </FieldValueContext>
  );
}
