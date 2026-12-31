import { recipe as navBarRecipe } from '../../generated/recipes/nav-bar';
import type { SamblComponent, SamblElementProps } from '../../system';
import { createPart, createRoot } from '../../system/recipe-parts';

type NavBarCenterOwnProps = {
  variant?: 'default' | 'prominent' | 'custom' | 'empty';
};

const CenterPart = createPart('nav-bar', 'center', 'div');
function Center({
  variant = 'default',
  ...props
}: SamblElementProps<'div'> & NavBarCenterOwnProps) {
  return <CenterPart {...props} data-variant={variant} />;
}

export const NavBar = {
  Root: createRoot('nav-bar', 'nav', 'root', navBarRecipe),
  Start: createPart('nav-bar', 'start', 'div'),
  Center: Center as SamblComponent<'div', NavBarCenterOwnProps>,
  End: createPart('nav-bar', 'end', 'div'),
};
