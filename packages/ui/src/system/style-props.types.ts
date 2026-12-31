import type { ComponentPropsWithRef, CSSProperties, ElementType, ReactElement } from 'react';
import type {
  DefaultStyleConditions,
  DefaultStyleTokens,
  DefaultTypographyTypes,
} from '../generated/default-style-types';

declare const styleRegistryBrand: unique symbol;
declare const componentTypeBrand: unique symbol;
export interface GeneratedStyleTokens {
  [styleRegistryBrand]?: never;
}
export interface GeneratedStyleConditions {
  [styleRegistryBrand]?: never;
}
/** Each exported platform registers its media condition names as separate properties. */
export interface GeneratedMediaConditionNames {
  [styleRegistryBrand]?: never;
}
export interface GeneratedTypographyTypes {
  [styleRegistryBrand]?: never;
}

type Registered<Custom, Default, Key extends PropertyKey> = Key extends keyof Custom
  ? Custom[Key]
  : Key extends keyof Default
    ? Default[Key]
    : never;
export type TypographyPreset = Registered<
  GeneratedTypographyTypes,
  DefaultTypographyTypes,
  'presets'
>;
export type MediaCondition = Registered<GeneratedStyleConditions, DefaultStyleConditions, 'names'>;
// Do not use bare `string`: it erases token literal completions in TS editors.
export type CustomCssString = string & {};
export type ResponsiveValue<Value> = Value | { [Condition in 'base' | MediaCondition]?: Value };
type ColorProperty = `${string}Color` | 'color' | 'fill' | 'stroke' | 'background';

type Category<Key> = Key extends
  | `margin${string}`
  | `padding${string}`
  | `scrollMargin${string}`
  | `scrollPadding${string}`
  | `inset${string}`
  | 'gap'
  | 'rowGap'
  | 'columnGap'
  | 'top'
  | 'right'
  | 'bottom'
  | 'left'
  ? 'spacing'
  : Key extends
        | 'width'
        | 'height'
        | 'boxSize'
        | 'minBoxSize'
        | 'maxBoxSize'
        | 'minWidth'
        | 'maxWidth'
        | 'minHeight'
        | 'maxHeight'
        | 'blockSize'
        | 'inlineSize'
        | `${'min' | 'max'}BlockSize`
        | `${'min' | 'max'}InlineSize`
        | 'flexBasis'
    ? 'sizes'
    : Key extends ColorProperty
      ? 'colors'
      : Key extends `${string}Radius`
        ? 'radii'
        : Key extends `${'border' | 'outline'}${string}Width` | 'strokeWidth'
          ? 'borderWidths'
          : Key extends 'fontFamily'
            ? 'fonts'
            : Key extends 'fontSize'
              ? 'fontSizes'
              : Key extends 'fontWeight'
                ? 'fontWeights'
                : Key extends 'lineHeight'
                  ? 'lineHeights'
                  : Key extends 'letterSpacing'
                    ? 'letterSpacings'
                    : Key extends 'boxShadow' | 'textShadow'
                      ? 'shadows'
                      : Key extends `${string}Duration` | `${string}Delay`
                        ? 'durations'
                        : Key extends 'opacity'
                          ? 'opacity'
                          : never;
type Token<Key> = Registered<GeneratedStyleTokens, DefaultStyleTokens, Category<Key>>;

type Literal<Value> = Value extends string ? (string extends Value ? never : Value) : Value;
type StyleInputs = CSSProperties & {
  /** Set both dimensions using the same size tokens as width and height. An explicit side wins at its breakpoint. */
  boxSize: CSSProperties['width'];
  /** Set minWidth and minHeight together. An explicit side wins at its breakpoint. */
  minBoxSize: CSSProperties['minWidth'];
  /** Set maxWidth and maxHeight together. An explicit side wins at its breakpoint. */
  maxBoxSize: CSSProperties['maxWidth'];
};
type StyleValue<Key extends keyof StyleInputs> = Key extends ColorProperty
  ? Token<Key> | CustomCssString
  : Token<Key> | Literal<StyleInputs[Key]> | CustomCssString | number;
export type SamblCssProperties = {
  [Key in keyof StyleInputs]?: StyleValue<Key>;
};
/** CSS values and media names both keep their generated literal completions. */
export type SamblStyleProps = {
  [Key in keyof StyleInputs]?: ResponsiveValue<StyleValue<Key>>;
} & { [Condition in MediaCondition]?: SamblCssProperties & { preset?: TypographyPreset } };
export type SamblElementProps<Element extends ElementType> = Omit<
  ComponentPropsWithRef<Element>,
  keyof SamblStyleProps | 'as' | 'asChild' | 'preset'
> &
  SamblStyleProps & {
    as?: ElementType;
    asChild?: boolean;
    /** Apply a generated semantic typography preset to this element. */
    preset?: ResponsiveValue<TypographyPreset>;
  };

export type SamblComponent<Default extends ElementType, Own = Record<never, never>> = {
  /** Retain the default element and recipe props when another Sambl element extends this one. */
  readonly [componentTypeBrand]: { element: Default; props: Own };
  <As extends ElementType>(
    props: Omit<SamblElementProps<As>, keyof Own | 'as'> & Own & { as: As },
  ): ReactElement | null;
  (props: Omit<SamblElementProps<Default>, keyof Own> & Own): ReactElement | null;
};
