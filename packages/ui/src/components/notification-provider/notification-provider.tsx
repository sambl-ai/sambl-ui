import {
  Toaster as ArkToaster,
  type CreateToasterProps,
  type CreateToasterReturn,
  createToaster as createArkToaster,
} from '@ark-ui/react/toast';
import type { ComponentProps, ReactNode } from 'react';
import { recipe as notificationProviderRecipe } from '../../generated/recipes/notification-provider';
import { createSamblElement, type SamblElementProps } from '../../system';
import { RecipeScope } from '../../system/recipe-context';
import { useRootRecipe } from '../../system/recipe-parts';
import type { RecipeVariants } from '../../system/system.types';

const StyledToaster = createSamblElement(ArkToaster);

const explicitGaps = new WeakMap<object, number>();
type RootProps = Omit<
  SamblElementProps<typeof ArkToaster>,
  keyof RecipeVariants<'notification-provider'>
> &
  RecipeVariants<'notification-provider'>;

export function createToaster<T = ReactNode>(props: CreateToasterProps): CreateToasterReturn<T> {
  const toaster = createArkToaster<T>({ removeDelay: 0, ...props });
  if (props.gap !== undefined) explicitGaps.set(toaster, props.gap);
  return toaster;
}

export function NotificationProvider(props: RootProps) {
  const { nativeProps, slots } = useRootRecipe(
    'notification-provider',
    props as unknown as Record<string, unknown>,
    notificationProviderRecipe,
  );
  const { toaster, className, style, ...rest } = nativeProps as unknown as ComponentProps<
    typeof ArkToaster
  >;
  const customGap =
    explicitGaps.get(toaster) ?? (toaster.attrs.gap !== 16 ? toaster.attrs.gap : undefined);
  return (
    <RecipeScope name="notification-provider" slots={slots}>
      <StyledToaster
        {...rest}
        toaster={toaster}
        className={[slots.root, slots.notifications, className].filter(Boolean).join(' ')}
        style={{ ...style, ...(customGap === undefined ? {} : { gap: `${customGap}px` }) }}
        data-sambl-root="notification-provider"
      />
    </RecipeScope>
  );
}
