import { Toast as ArkToast } from '@ark-ui/react/toast';
import {
  Children,
  type ComponentProps,
  createContext,
  isValidElement,
  type ReactNode,
  useContext,
} from 'react';
import { recipe as toastRecipe } from '../../generated/recipes/toast';
import { createPart, createRoot } from '../../system/recipe-parts';
import { createIconPart } from '../icon/internal/create-icon-part';

const RecipeRoot = createRoot('toast', ArkToast.Root, 'root', toastRecipe);
const LabelWrapper = createPart('toast', 'label-wrapper', 'div');
const LabelPart = createPart('toast', 'label', ArkToast.Title);
const Icon = createIconPart('toast');
const Compensation = createPart('toast', 'compensation', 'span');
const WithIcon = createContext(false);

function hasIcon(children: ReactNode): boolean {
  return Children.toArray(children).some(
    (child) =>
      isValidElement<{ children?: ReactNode }>(child) &&
      (child.type === Icon || hasIcon(child.props.children)),
  );
}

function Root(props: ComponentProps<typeof RecipeRoot>) {
  return (
    <WithIcon.Provider value={hasIcon(props.children)}>
      <RecipeRoot {...props} />
    </WithIcon.Provider>
  );
}

function Label(props: ComponentProps<typeof LabelPart>) {
  const compensate = useContext(WithIcon);
  return (
    <LabelWrapper>
      <LabelPart {...props} />
      {compensate && <Compensation aria-hidden="true" data-sambl-compensation="end" />}
    </LabelWrapper>
  );
}

export const Toast = { Root: Root as typeof RecipeRoot, Label, Icon };
