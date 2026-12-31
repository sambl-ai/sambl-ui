import type { SamblElementProps } from '../../system';
import type { InputMaskOptions } from '../../system/input-mask.types';
import type { RecipeVariants } from '../../system/system.types';

type InlineRootBase = InputMaskOptions &
  Omit<RecipeVariants<'inline-input'>, 'mask'> & {
    invalid?: boolean;
  };

export type InlineInputRootProps =
  | (Omit<
      SamblElementProps<'textarea'>,
      'mask' | 'as' | 'asChild' | keyof RecipeVariants<'inline-input'>
    > &
      InlineRootBase & { as?: 'textarea' })
  | (Omit<
      SamblElementProps<'input'>,
      'mask' | 'as' | 'asChild' | 'size' | keyof RecipeVariants<'inline-input'>
    > &
      InlineRootBase & { as: 'input' });
