import { isValidElement } from 'react';
import { recipe as tappableRecipe } from '../../generated/recipes/tappable';
import type { SamblComponent } from '../../system';
import { createRoot } from '../../system/recipe-parts';
import type { TappableOwnProps, TappableProps } from './tappable.types';

const RecipeRoot = createRoot('tappable', 'button', 'root', tappableRecipe);

function Root({ type, children, ...props }: TappableProps) {
  const nativeButton = props.asChild
    ? isValidElement(children) && children.type === 'button'
    : !props.as || props.as === 'button';
  return (
    <RecipeRoot
      {...props}
      type={props.as || props.asChild ? type : (type ?? 'button')}
      disabled={nativeButton ? props.disabled : undefined}
      aria-disabled={
        props.as || props.asChild ? props.disabled || undefined : props['aria-disabled']
      }
      onClickCapture={(event) => {
        if (props.disabled) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        props.onClickCapture?.(event);
      }}
      onClick={(event) => {
        if (props.disabled) {
          event.preventDefault();
          return;
        }
        props.onClick?.(event);
      }}
    >
      {props.asChild ? children : <span data-sambl-tappable-slot="">{children}</span>}
    </RecipeRoot>
  );
}

export const Tappable = Root as SamblComponent<'button', TappableOwnProps>;
