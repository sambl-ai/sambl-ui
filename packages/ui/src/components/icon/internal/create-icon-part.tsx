import { Activity, type ComponentType, Fragment, isValidElement, type ReactElement } from 'react';
import { createSamblElement, type SamblComponent } from '../../../system';
import { createPart } from '../../../system/recipe-parts';
import { Icon, type IconProps } from '../index';

type GraphicProps = IconProps & ({ children: ReactElement } | { viewBox: string });
type MarkerProps = Pick<IconProps, 'viewBox' | 'size' | 'title'>;
export type IconPartComponent<Extra = unknown> = ((
  props: GraphicProps & Extra,
) => ReactElement | null) &
  SamblComponent<'span', MarkerProps & Extra>;

/** SVG parts use Icon for drawing children. Supplied icons retain their own viewBox. */
export function createIconPart(name: string, part: string, defaultViewBox: string): typeof Icon;
export function createIconPart(name?: string, part?: string): IconPartComponent;
export function createIconPart(name?: string, part = 'icon', defaultViewBox?: string) {
  const Part = (
    name ? createPart(name, part, 'svg') : createSamblElement('svg')
  ) as ComponentType<IconProps>;

  function IconPart({
    as,
    asChild,
    children,
    size,
    width,
    height,
    ...props
  }: IconProps & { hidden?: boolean }) {
    const viewBox = props.viewBox ?? defaultViewBox;
    const graphic =
      isValidElement(children) &&
      children.type !== Fragment &&
      (!viewBox || children.type === 'svg' || typeof children.type !== 'string');
    const slot = asChild ?? (!as && graphic);
    const Target = as ?? (viewBox ? Icon : 'span');
    const drawsSvg = !slot && (Target === Icon || Target === 'svg');
    const content = (
      <Part
        {...props}
        {...(drawsSvg && viewBox ? { viewBox } : {})}
        as={Target}
        asChild={slot}
        width={width ?? size}
        height={height ?? size}
      >
        {children}
      </Part>
    );
    // A caller's component may discard Ark's hidden prop. Keep visibility outside
    // that boundary without inserting another DOM element around a graphic.
    const target = slot && isValidElement(children) ? children.type : Target;
    if (typeof props.hidden !== 'boolean' || typeof target === 'string' || target === Icon)
      return content;
    return <Activity mode={props.hidden ? 'hidden' : 'visible'}>{content}</Activity>;
  }

  return IconPart as IconPartComponent | typeof Icon;
}
