import type { ReactNode } from 'react';
import type { SamblElementProps } from '../../system';
import type { InputMaskOptions } from '../../system/input-mask.types';
import type { RecipeVariants } from '../../system/system.types';

export type InputRootProps = Omit<
  SamblElementProps<'input'>,
  'mask' | 'size' | 'asChild' | keyof RecipeVariants<'input'>
> &
  InputMaskOptions &
  Omit<RecipeVariants<'input'>, 'mask'> & {
    /** Mirrors invalid state on the visual wrapper for token state selectors. */
    invalid?: boolean;
    /** Shows the contract-sized loader after the text and addons. */
    loading?: boolean;
    loadingIndicator?: ReactNode;
  };
