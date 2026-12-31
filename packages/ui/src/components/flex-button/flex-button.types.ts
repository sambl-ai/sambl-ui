import type { ReactNode } from 'react';
import type { SamblElementProps } from '../../system';
import type { RecipeVariants } from '../../system/system.types';

export type FlexButtonRootOwnProps = RecipeVariants<'flex-button'> & {
  loading?: boolean;
  loadingLabel?: string;
  loadingIndicator?: ReactNode;
};

export type FlexButtonRootProps = Omit<SamblElementProps<'button'>, keyof FlexButtonRootOwnProps> &
  FlexButtonRootOwnProps;
