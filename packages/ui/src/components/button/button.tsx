import { Children, cloneElement, type ElementType, isValidElement, type ReactNode } from 'react';
import { recipe as buttonRecipe } from '../../generated/recipes/button';
import type { SamblComponent, SamblElementProps } from '../../system';
import { createPart, createRoot } from '../../system/recipe-parts';
import { createIconPart } from '../icon/internal/create-icon-part';
import type { ButtonRootOwnProps, ButtonRootProps } from './button.types';
import { actionGuard } from './internal/action-guard';
import { ActionLoader, useActionLoaderAppearance } from './internal/action-loader';

const RecipeRoot = createRoot('button', 'button', 'root', buttonRecipe);
const Content = createPart('button', 'content', 'span');
const LabelWrapper = createPart('button', 'label', 'span');
const Icon = createIconPart('button');
const Compensation = createPart('button', 'compensation', 'span');
const ButtonFocusRing = createPart('button', 'focus-ring', 'span');

function Label(props: SamblElementProps<'span'>) {
  return <LabelWrapper {...props} data-sambl-button-label="" />;
}

// Read only the public parts in order. Text in an icon or a custom child is not a Label.
function contentLayout(children: ReactNode) {
  let hasLabel = false;
  let leading = false;
  let trailing = false;
  function visit(nodes: ReactNode) {
    Children.forEach(nodes, (child) => {
      if (!isValidElement<{ children?: ReactNode }>(child)) return;
      if (child.type === Icon) {
        if (hasLabel) trailing = true;
        else leading = true;
        return;
      }
      if (child.type === Label) {
        hasLabel = true;
        return;
      }
      visit(child.props.children);
    });
  }
  visit(children);
  return { compensateStart: trailing, compensateEnd: leading && hasLabel };
}

// The recipe owns compensation.width for each size. Keep it separate from caller padding.
function balancedContent(children: ReactNode) {
  const { compensateStart, compensateEnd } = contentLayout(children);
  return (
    <>
      {compensateStart && <Compensation aria-hidden="true" data-sambl-compensation="start" />}
      <Content>{children}</Content>
      {compensateEnd && <Compensation aria-hidden="true" data-sambl-compensation="end" />}
    </>
  );
}

function balanceChild(child: ReactNode) {
  if (!isValidElement<{ children?: ReactNode }>(child)) return child;
  return cloneElement(child, {}, balancedContent(child.props.children));
}

function targetsButton(
  as: ElementType | undefined,
  asChild: boolean | undefined,
  children: ReactNode,
) {
  if (asChild) return isValidElement(children) && children.type === 'button';
  return !as || as === 'button';
}

function Root({
  loading,
  loadingLabel = 'Loading',
  loadingIndicator,
  type,
  children,
  ...props
}: ButtonRootProps) {
  const disabled = Boolean(props.disabled || loading);
  const nativeButton = targetsButton(props.as, props.asChild, children);
  const loaderAppearance = useActionLoaderAppearance(props);
  const loader = (
    <Content aria-hidden="true">
      {loadingIndicator ?? <ActionLoader {...loaderAppearance} />}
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
        loading ? (
          child
        ) : (
          balanceChild(child)
        )
      ) : (
        <>
          {loading ? loader : balancedContent(children)}
          <ButtonFocusRing aria-hidden="true" />
        </>
      )}
    </RecipeRoot>
  );
}

export const Button = {
  Root: Root as SamblComponent<'button', ButtonRootOwnProps>,
  Label,
  Icon,
};
