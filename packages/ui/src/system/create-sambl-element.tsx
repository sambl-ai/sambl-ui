import { ark } from '@ark-ui/react/factory';
import { type ElementType, type ReactNode, useEffect } from 'react';
import { mergeElementDefaults, remainingElementConditions } from './element-defaults';
import { RuntimeStyle } from './runtime-style';
import { useSamblSystem } from './sambl-provider';
import { splitStyleProps } from './style-props';
import type { SamblComponent, SamblElementProps, SamblStyleProps } from './style-props.types';
import { resolveTypographyLayers } from './typography-props';

function preserveIntrinsicDimensions(
  target: ElementType,
  props: Record<string, unknown>,
  native: Record<string, unknown>,
) {
  if (!['svg', 'img', 'video', 'canvas', 'input'].includes(String(target))) return;
  for (const dimension of ['width', 'height'] as const) {
    const value = props[dimension];
    if (
      typeof value === 'number' ||
      (typeof value === 'string' && (target === 'svg' || /^\d+$/.test(value)))
    )
      native[dimension] = value;
  }
}

type ElementDefaults = SamblStyleProps & Pick<SamblElementProps<'div'>, 'preset'>;
type ElementDefinition = { Component: ElementType; defaults: readonly ElementDefaults[] };
const definitions = new WeakMap<object, ElementDefinition>();

/**
 * Extend a DOM tag or component with responsive styles, retaining its behavior and native props.
 * Inheritance precedence is base defaults < derived defaults < explicit JSX props.
 */
export function createSamblElement<Element extends ElementType, Own>(
  Component: SamblComponent<Element, Own>,
  defaults?: ElementDefaults,
): SamblComponent<Element, Own>;
export function createSamblElement<Element extends ElementType>(
  Component: Element,
  defaults?: ElementDefaults,
): SamblComponent<Element>;
export function createSamblElement<Element extends ElementType>(
  Component: Element,
  defaults?: ElementDefaults,
): SamblComponent<Element> {
  const inherited = typeof Component === 'string' ? undefined : definitions.get(Component);
  const Base = inherited?.Component ?? Component;
  const inheritedLayers = inherited?.defaults ?? [];
  const styleLayers = defaults ? [...inheritedLayers, defaults] : inheritedLayers;
  function SamblElement(props: SamblElementProps<Element>) {
    const system = useSamblSystem();
    const { as, asChild, ...rest } = props;
    const { activePreset, layers } = resolveTypographyLayers([...styleLayers, rest], system);
    const presetClass =
      typeof activePreset === 'string' ? system.typography?.[activePreset] : undefined;
    const conditions = Object.keys(system.conditions ?? {});
    const merged = mergeElementDefaults(layers, conditions);
    const { native, className, css, tokenCategories } = splitStyleProps(merged, system);
    const recipeConditions =
      typeof Base === 'string' ? {} : remainingElementConditions(merged, conditions);
    const Target = as ?? Base;
    preserveIntrinsicDimensions(Target, props, native);
    const categories = [...tokenCategories, ...(activePreset ? ['typography'] : [])].join(',');
    useEffect(() => {
      if (categories) void system.loadStyleTokens?.(categories.split(','));
    }, [categories, system.loadStyleTokens]);
    const classes =
      [native.className, presetClass, className].filter(Boolean).join(' ') || undefined;
    const Render = (typeof Base === 'string' ? (asChild ? ark.div : Target) : Base) as ElementType;
    const Override = as as ElementType;
    const content =
      typeof Base !== 'string' && as && !asChild ? (
        <Render {...native} {...recipeConditions} className={classes} asChild>
          <Override>{native.children as ReactNode}</Override>
        </Render>
      ) : (
        <Render
          {...native}
          {...recipeConditions}
          className={classes}
          {...(asChild ? { asChild: true } : {})}
        />
      );
    return (
      <>
        {css && (
          <RuntimeStyle
            id={className ?? 'sambl-style'}
            css={css}
            precedence="sambl-overrides"
            nonce={system.styleNonce}
          />
        )}
        {content}
      </>
    );
  }
  definitions.set(SamblElement, { Component: Base, defaults: styleLayers });
  return SamblElement as SamblComponent<Element>;
}
