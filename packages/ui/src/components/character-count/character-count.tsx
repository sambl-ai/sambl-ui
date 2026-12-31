import type { ReactNode } from 'react';
import { recipe as characterCountRecipe } from '../../generated/recipes/character-count';
import type { SamblElementProps } from '../../system';
import { createSamblElement } from '../../system';
import { useFieldValue } from '../../system/field-value-context';
import { RecipeScope } from '../../system/recipe-context';
import { useRootRecipe } from '../../system/recipe-parts';

export type CharacterCountProps = Omit<SamblElementProps<'output'>, 'children'> & {
  count?: number | string;
  total?: number | string;
  /** Override the field's validation state, including with false for a valid count. */
  error?: unknown;
  invalid?: boolean;
  children?: ReactNode;
};

const Output = createSamblElement('output');

export function CharacterCount({
  count,
  total,
  invalid,
  error,
  children,
  ...props
}: CharacterCountProps) {
  const field = useFieldValue()?.context;
  const currentCount = count ?? field?.count ?? 0;
  const currentTotal = total ?? field?.maxLength;
  const isInvalid = error === undefined ? (invalid ?? field?.invalid) : Boolean(error);
  const { slots, nativeProps } = useRootRecipe('character-count', props, characterCountRecipe);
  const native = nativeProps as SamblElementProps<'output'>;
  const className = [slots.root, native.className].filter(Boolean).join(' ');
  return (
    <RecipeScope name="character-count" slots={slots}>
      <Output
        {...native}
        className={className}
        data-invalid={isInvalid ? '' : undefined}
        aria-label={
          native['aria-label'] ??
          (currentTotal === undefined
            ? `${currentCount} characters`
            : `${currentCount} of ${currentTotal} characters`)
        }
      >
        {/* Form reset replaces an output's descendants with text. Keep the default value a single string. */}
        {children ??
          (currentTotal === undefined ? String(currentCount) : `${currentCount} / ${currentTotal}`)}
      </Output>
    </RecipeScope>
  );
}
