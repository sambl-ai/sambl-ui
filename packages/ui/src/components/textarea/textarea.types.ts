import type { SamblElementProps } from '../../system';
import type { InputMaskOptions } from '../../system/input-mask.types';
import type { RecipeVariants } from '../../system/system.types';

export type TextareaRootProps = Omit<
  SamblElementProps<'textarea'>,
  'mask' | 'asChild' | keyof RecipeVariants<'textarea'>
> &
  InputMaskOptions & {
    /** Fixed number of visible lines, or the minimum when automatic resizing is enabled. */
    rows?: number;
    /** Grow and shrink with content, starting at `rows` and stopping at `maxRows`. */
    autoResize?: boolean;
    /** Maximum visible lines. Supplying this also enables automatic resizing. */
    maxRows?: number;
  } & Omit<RecipeVariants<'textarea'>, 'mask'> & {
    /** Mirrors invalid state on the visual wrapper for token state selectors. */
    invalid?: boolean;
    disabled?: boolean;
    readOnly?: boolean;
    required?: boolean;
  };
