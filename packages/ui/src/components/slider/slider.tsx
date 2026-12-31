import { Slider as ArkSlider, useSliderContext } from '@ark-ui/react/slider';
import { Children, type ComponentPropsWithRef, type CSSProperties, isValidElement } from 'react';
import { recipe as sliderRecipe } from '../../generated/recipes/slider';
import { createSamblElement } from '../../system';
import { createPart, createRoot } from '../../system/recipe-parts';

const RecipeRoot = createRoot('slider', ArkSlider.Root, 'root', sliderRecipe);
function Root(props: ComponentPropsWithRef<typeof RecipeRoot>) {
  return <RecipeRoot {...props} data-readonly={props.readOnly ? '' : undefined} />;
}
const RecipeRange = createPart('slider', 'indicator', ArkSlider.Range);
const RecipeThumb = createPart('slider', 'knob', ArkSlider.Thumb);
const FocusRing = createPart('slider', 'focus-ring', 'span');

function Range({ style, ...props }: ComponentPropsWithRef<typeof RecipeRange>) {
  const slider = useSliderContext();
  const range = slider.getRangeProps();
  const lastIndex = Math.max(0, slider.value.length - 1);
  // Ark's measured offsets already point at the thumb centres, including contained thumbs.
  const startEdge = lastIndex ? 'var(--slider-thumb-offset-0)' : '0%';
  const endEdge = `calc(100% - var(--slider-thumb-offset-${lastIndex}))`;
  const edgeStyle: CSSProperties =
    slider.getThumbProps({ index: 0 })['aria-orientation'] === 'vertical'
      ? {}
      : range.dir === 'rtl'
        ? { left: endEdge, right: startEdge }
        : { right: endEdge, left: startEdge };
  return <RecipeRange {...props} style={{ ...edgeStyle, ...style }} />;
}

function Thumb({ children, ...props }: ComponentPropsWithRef<typeof RecipeThumb>) {
  const hasFocusRing = Children.toArray(children).some(
    (child) => isValidElement(child) && child.type === FocusRing,
  );
  return (
    <RecipeThumb {...props}>
      {children}
      {!hasFocusRing && <FocusRing aria-hidden="true" />}
    </RecipeThumb>
  );
}

export const Slider = {
  Root: Root as typeof RecipeRoot,
  Label: createSamblElement(ArkSlider.Label),
  ValueText: createSamblElement(ArkSlider.ValueText),
  Control: createPart('slider', 'control', ArkSlider.Control),
  Track: createPart('slider', 'track', ArkSlider.Track),
  Range,
  Thumb,
  FocusRing,
  HiddenInput: createSamblElement(ArkSlider.HiddenInput),
  MarkerGroup: createSamblElement(ArkSlider.MarkerGroup),
  Marker: createSamblElement(ArkSlider.Marker),
};
