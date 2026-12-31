import type { SamblElementProps } from '../../system';
import type { RecipeVariants } from '../../system/system.types';

export type TappableOwnProps = RecipeVariants<'tappable'> & {
  /** Block activation for native buttons and polymorphic or slotted elements. */
  disabled?: boolean;
};
export type TappableProps = Omit<SamblElementProps<'button'>, keyof TappableOwnProps> &
  TappableOwnProps;
