import { Children, isValidElement, type ReactNode } from 'react';
import { recipe as flexButtonRecipe } from '../../generated/recipes/flex-button';
import type { SamblComponent } from '../../system';
import { createPart, createRoot } from '../../system/recipe-parts';
import { actionGuard } from '../button/internal/action-guard';
import { ActionLoader, useActionLoaderAppearance } from '../button/internal/action-loader';
import { createIconPart } from '../icon/internal/create-icon-part';
import type { FlexButtonRootOwnProps, FlexButtonRootProps } from './flex-button.types';

const RecipeRoot = createRoot('flex-button', 'button', 'root', flexButtonRecipe);
const Content = createPart('flex-button', 'content', 'span');
const FocusRing = createPart('flex-button', 'focus-ring', 'span');

function includesContent(children: ReactNode): boolean {
  return Children.toArray(children).some(
    (child) => isValidElement(child) && child.type === Content,
  );
}

function Root({
  type,
  loading,
  loadingIndicator,
  loadingLabel = 'Loading',
  children,
  ...props
}: FlexButtonRootProps) {
  const disabled = Boolean(props.disabled || loading);
  const nativeButton = props.asChild
    ? isValidElement(children) && children.type === 'button'
    : !props.as || props.as === 'button';
  const loaderAppearance = useActionLoaderAppearance(props);
  const loader = (
    <Content aria-hidden="true">
      {loadingIndicator ?? <ActionLoader variant="tone" tone={loaderAppearance.tone} />}
    </Content>
  );
  const { guard, child } = actionGuard(
    disabled,
    loading,
    props.asChild ? children : null,
    loader,
    props.as === 'a',
  );
  return (
    <RecipeRoot
      {...props}
      type={props.as || props.asChild ? type : (type ?? 'button')}
      disabled={nativeButton ? disabled : undefined}
      aria-disabled={props.as || props.asChild ? disabled || undefined : props['aria-disabled']}
      {...guard}
      aria-busy={loading || undefined}
      aria-label={loading ? (props['aria-label'] ?? loadingLabel) : props['aria-label']}
      data-loading={loading ? '' : undefined}
    >
      {props.asChild ? (
        child
      ) : (
        <>
          {loading ? loader : includesContent(children) ? children : <Content>{children}</Content>}
          <FocusRing aria-hidden="true" />
        </>
      )}
    </RecipeRoot>
  );
}

export const FlexButton = {
  Root: Root as SamblComponent<'button', FlexButtonRootOwnProps>,
  Content,
  Icon: createIconPart('flex-button'),
};
