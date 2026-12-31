import type { ReactNode } from 'react';
import type { SamblElementProps } from '../../system';
import type { RecipeVariants } from '../../system/system.types';

export type ButtonRootOwnProps = RecipeVariants<'button'> & {
  /** Disables activation and exposes busy state while content is loading. */
  loading?: boolean;
  /** Accessible name while the normal content is replaced by a loader. */
  loadingLabel?: string;
  /** Optional loading presentation in place of the default Loader parts. */
  loadingIndicator?: ReactNode;
};

export type ButtonRootProps = Omit<SamblElementProps<'button'>, keyof ButtonRootOwnProps> &
  ButtonRootOwnProps;
