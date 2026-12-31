import { Checkbox as ArkCheckbox } from '@ark-ui/react/checkbox';
import type { ComponentProps } from 'react';
import { recipe as checkboxRecipe } from '../../generated/recipes/checkbox';
import { createSamblElement, type SamblComponent } from '../../system';
import {
  appendControlInput,
  nativeControlLabelProps,
} from '../../system/internal/append-control-input';
import { createPart, createRoot } from '../../system/recipe-parts';
import type { IconProps } from '../icon';
import { createIconPart } from '../icon/internal/create-icon-part';

const RecipeControl = createPart('checkbox', 'root', ArkCheckbox.Control);
const FocusRing = createPart('checkbox', 'focus-ring', 'span');
const IndicatorIcon = createIconPart('checkbox', 'icon', '0 0 24 24');

type IndicatorState = Pick<ComponentProps<typeof ArkCheckbox.Indicator>, 'indeterminate'>;
type IndicatorProps = ComponentProps<typeof IndicatorIcon> & IndicatorState;

function Indicator({ indeterminate, children, ...props }: IndicatorProps) {
  const useDefault = children === undefined && !props.as && !props.asChild && !props.viewBox;
  return (
    <ArkCheckbox.Indicator indeterminate={indeterminate} asChild>
      <IndicatorIcon {...props}>{useDefault ? defaultMark(indeterminate) : children}</IndicatorIcon>
    </ArkCheckbox.Indicator>
  );
}

function defaultMark(indeterminate: IndicatorState['indeterminate']) {
  return indeterminate ? (
    <rect x="4" y="11" width="16" height="2" rx="1" fill="currentColor" />
  ) : (
    <path
      d="M4.5 12.9142C4.25249 12.6667 4.12873 12.5429 4.08237 12.4002C4.04158 12.2747 4.04158 12.1395 4.08237 12.014C4.12873 11.8713 4.25249 11.7475 4.5 11.5C4.74751 11.2525 4.87127 11.1287 5.01397 11.0824C5.1395 11.0416 5.27472 11.0416 5.40024 11.0824C5.54295 11.1287 5.6667 11.2525 5.91421 11.5L9.29289 14.8787C9.38575 14.9715 9.49599 15.0452 9.61732 15.0955C9.73864 15.1457 9.86868 15.1716 10 15.1716C10.1313 15.1716 10.2614 15.1457 10.3827 15.0955C10.504 15.0452 10.6142 14.9715 10.7071 14.8787L18.0858 7.5C18.3333 7.25249 18.4571 7.12873 18.5998 7.08237C18.7253 7.04158 18.8605 7.04158 18.986 7.08237C19.1287 7.12873 19.2525 7.25249 19.5 7.5C19.7475 7.74751 19.8713 7.87127 19.9176 8.01397C19.9584 8.1395 19.9584 8.27472 19.9176 8.40024C19.8713 8.54295 19.7475 8.6667 19.5 8.91421L10 18.4142L4.5 12.9142Z"
      fillRule="evenodd"
      clipRule="evenodd"
      fill="currentColor"
    />
  );
}

function Control({ children, ...props }: ComponentProps<typeof RecipeControl>) {
  if (props.asChild) return <RecipeControl {...props}>{children}</RecipeControl>;
  return (
    <RecipeControl {...props}>
      <FocusRing aria-hidden="true" />
      {children}
    </RecipeControl>
  );
}

function NativeRoot({ children, asChild, ...props }: ComponentProps<typeof ArkCheckbox.Root>) {
  return (
    <ArkCheckbox.Root {...props} asChild={asChild}>
      {appendControlInput(
        children,
        <ArkCheckbox.HiddenInput {...nativeControlLabelProps(props)} />,
        asChild,
      )}
    </ArkCheckbox.Root>
  );
}

export const Checkbox = {
  Root: createRoot('checkbox', NativeRoot, 'interactive', checkboxRecipe),
  Control,
  Indicator: Indicator as SamblComponent<'svg', Pick<IconProps, 'size' | 'title'> & IndicatorState>,
  Group: createSamblElement(ArkCheckbox.Group),
};
