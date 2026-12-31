import { type ComponentProps, type CSSProperties, createContext, useContext } from 'react';
import { recipe as richIconRecipe } from '../../generated/recipes/rich-icon';
import { createSamblElement, type SamblElementProps, useSamblSystem } from '../../system';
import { useSlotClasses } from '../../system/recipe-context';
import { createPart, createRoot } from '../../system/recipe-parts';
import { createIconPart } from '../icon/internal/create-icon-part';
import { type RichIconShape, shapeGeometry, shapeMask } from './internal/shapes';
import { prependSurface, Surface, splitSurfaceProps } from './internal/surface';

const ShapeContext = createContext<{
  shape: RichIconShape;
  outline: Record<string, unknown>;
}>({ shape: 'squircle', outline: {} });
const BaseRoot = createRoot('rich-icon', 'span', 'root', richIconRecipe);

function Root({
  shape = 'squircle',
  children,
  ...props
}: ComponentProps<typeof BaseRoot> & {
  shape?: RichIconShape;
}) {
  const system = useSamblSystem();
  const { root, surface, outline } = splitSurfaceProps(props, Object.keys(system.conditions ?? {}));
  const style = {
    ...root.style,
    '--sambl-rich-icon-mask': shapeMask(shape),
  } as CSSProperties;
  return (
    <ShapeContext.Provider value={{ shape, outline }}>
      <BaseRoot
        {...root}
        data-sambl-shape={typeof shape === 'string' ? shape : 'custom'}
        style={style}
      >
        {prependSurface(
          children,
          <Surface {...surface} data-sambl-rich-icon-surface="" aria-hidden="true" />,
          props.asChild,
        )}
      </BaseRoot>
    </ShapeContext.Provider>
  );
}

const StrokeElement = createSamblElement('svg');

function Stroke({ children, ...props }: SamblElementProps<'svg'>) {
  const context = useContext(ShapeContext);
  const geometry = shapeGeometry(context.shape);
  const className = useSlotClasses('rich-icon', ['stroke'], props.className);
  return (
    <StrokeElement
      {...context.outline}
      {...props}
      style={{ ...(context.outline.style as CSSProperties | undefined), ...props.style }}
      className={className}
      data-sambl-rich-icon-stroke=""
      viewBox={geometry.viewBox}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {props.asChild ? (
        children
      ) : (
        <>
          <path d={geometry.path} vectorEffect="non-scaling-stroke" />
          {children}
        </>
      )}
    </StrokeElement>
  );
}

export const RichIcon = {
  Root,
  MaskedContent: createPart('rich-icon', 'masked-content', 'span'),
  Image: createPart('rich-icon', 'image', 'img'),
  Slot: createPart('rich-icon', 'slot', 'span'),
  Graphic: createIconPart('rich-icon'),
  Stroke,
};
