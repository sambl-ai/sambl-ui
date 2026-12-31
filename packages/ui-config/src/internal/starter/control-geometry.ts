import { getTokenAtPath, type TokenContractV1 } from '@sambl/token-contract';
import type { UiSlotStyles } from '../../types';
import { contractTokenVariable } from '../token-css';

export const inlineCenter: UiSlotStyles = {
  root: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
  },
};

export const centeredIcon = { ...inlineCenter.root, flexShrink: 0 } as const;

export const iconDimensions = (size: string | undefined) => ({
  width: size,
  height: size,
});

export const figmaTextFeatures = '"ss01" 1, "ss02" 1, "ss03" 1, "ss05" 1, "ss09" 1';

export const nativeInput = {
  appearance: 'none',
  '&::-webkit-search-cancel-button': { display: 'none' },
  border: 0,
  background: 'transparent',
  color: 'inherit',
  font: 'inherit',
  minWidth: 0,
  width: '100%',
  outline: 'none',
} as const;

export const containedAction: UiSlotStyles = {
  root: {
    ...inlineCenter.root,
    position: 'relative',
    appearance: 'none',
    background: 'transparent',
    borderStyle: 'solid',
    borderColor: 'transparent',
    padding: 0,
    font: 'inherit',
    cursor: 'pointer',
  },
  content: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    whiteSpace: 'nowrap',
  },
  label: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center' },
  icon: centeredIcon,
  compensation: { display: 'block', flexShrink: 0 },
};

export const interactiveControl = {
  cursor: 'pointer',
  '&[data-disabled], &[data-readonly], &[aria-disabled="true"], &[aria-readonly="true"]': {
    cursor: 'default',
  },
  '& [data-part="control"], & [data-part="label"], & [data-part="thumb"], & [data-part="track"]': {
    cursor: 'inherit',
  },
};
export const selectionControl: UiSlotStyles = {
  interactive: interactiveControl,
  root: {
    ...inlineCenter.root,
    position: 'relative',
    borderStyle: 'solid',
    flexShrink: 0,
    verticalAlign: 'middle',
  },
  icon: centeredIcon,
};

export const inputStates = {
  interaction: {
    hover:
      '&:hover:not(:disabled):not([data-disabled]):not(:focus-within):not([data-focus]):not([data-focus-visible]), &[data-hover]:not(:disabled):not([data-disabled]):not(:focus-within):not([data-focus]):not([data-focus-visible])',
    focus: '&:focus-visible, &:focus-within, &[data-focus], &[data-focus-visible]',
    disabled: '&:disabled, &:has(:disabled), &[data-disabled]',
  },
  validation: {
    error: '&[data-invalid], &[aria-invalid="true"], &:has([aria-invalid="true"])',
    valid: '&:not([data-invalid]):not([aria-invalid="true"]):not(:has([aria-invalid="true"]))',
  },
};

export function tappableMotion(contract: TokenContractV1 | undefined): UiSlotStyles {
  if (!contract) return {};
  const path = 'components.items.tappable.interaction.motion.hover-scale';
  const duration = getTokenAtPath(contract, `${path}.timeline.duration`)?.value;
  const easing = getTokenAtPath(contract, `${path}.timeline.easing`)?.value;
  const scale = getTokenAtPath(contract, `${path}.slot.keyframes.1.scale`)?.value;
  if (typeof duration !== 'number' || typeof easing !== 'string' || typeof scale !== 'number')
    return {};
  return {
    root: {
      transition: `transform ${duration}ms ${easing.replace('cubicBezier', 'cubic-bezier')}`,
      '&:hover, &[data-hover]': { transform: `scale(${scale})` },
      '&:active, &[data-active]': { transform: 'scale(1)' },
      '@media (prefers-reduced-motion: reduce)': { transition: 'none', transform: 'none' },
    },
  };
}

export function segmentCornerVariants(contract: TokenContractV1 | undefined) {
  if (!contract) return {};
  const variants: Record<string, UiSlotStyles> = {};
  for (const size of Object.keys(contract.components.items.segment?.size ?? {})) {
    const start =
      contractTokenVariable(contract, `components.items.segment.size.${size}.root.corner-radius`) ??
      contractTokenVariable(
        contract,
        `components.items.segment.size.${size}.position-start-root.corner-radius`,
      );
    const end =
      contractTokenVariable(contract, `components.items.segment.size.${size}.root.corner-radius`) ??
      contractTokenVariable(
        contract,
        `components.items.segment.size.${size}.position-end-root.corner-radius`,
      );
    if (!start && !end) continue;
    variants[size] = {
      root: {
        ...(start
          ? {
              '&:nth-child(1 of [data-sambl-root="segment"]):not(:nth-last-child(1 of [data-sambl-root="segment"]))':
                {
                  borderStartStartRadius: start,
                  borderEndStartRadius: start,
                  borderStartEndRadius: 0,
                  borderEndEndRadius: 0,
                },
            }
          : {}),
        ...(end
          ? {
              '&:nth-last-child(1 of [data-sambl-root="segment"]):not(:nth-child(1 of [data-sambl-root="segment"]))':
                {
                  borderStartEndRadius: end,
                  borderEndEndRadius: end,
                  borderStartStartRadius: 0,
                  borderEndStartRadius: 0,
                },
            }
          : {}),
        '&:not(:nth-child(1 of [data-sambl-root="segment"])):not(:nth-last-child(1 of [data-sambl-root="segment"]))':
          {
            borderRadius: 0,
          },
      },
    };
  }
  return variants;
}

export function segmentedContainerVariants(contract: TokenContractV1 | undefined) {
  if (!contract) return {};
  const variants: Record<string, UiSlotStyles> = {};
  for (const size of Object.keys(contract.components.items['segmented-control']?.size ?? {})) {
    const prefix = `components.items.segmented-control.size.${size}.root`;
    const padding = contractTokenVariable(contract, `${prefix}.padding`);
    const border = contractTokenVariable(contract, `${prefix}.border-width`);
    if (!padding || !border) continue;
    // Figma's inside stroke occupies the padding; CSS borders otherwise add two pixels.
    variants[size] = { root: { padding: `max(0px, calc(${padding} - ${border}))` } };
  }
  return variants;
}

export function actionLoaderVariants(contract: TokenContractV1 | undefined, componentName: string) {
  if (!contract) return {};
  const variants: Record<string, UiSlotStyles> = {};
  for (const size of Object.keys(contract.components.items[componentName]?.size ?? {})) {
    const iconSize = contractTokenVariable(
      contract,
      `components.items.${componentName}.size.${size}.icon.size`,
    );
    if (!iconSize) continue;
    variants[size] = { root: { '--sambl-action-icon-size': iconSize } };
  }
  return variants;
}

export function inputLoaderVariants(contract: TokenContractV1 | undefined) {
  if (!contract) return {};
  const variants: Record<string, UiSlotStyles> = {};
  for (const size of Object.keys(contract.components.items.input?.size ?? {})) {
    const iconSize = contractTokenVariable(
      contract,
      `components.items.input.size.${size}.icon.size`,
    );
    if (!iconSize) continue;
    variants[size] = {
      root: {
        '& [data-sambl-input-loader], & [data-sambl-input-loader] [data-sambl-root="loader"]': {
          width: iconSize,
          height: iconSize,
          flexShrink: 0,
        },
      },
    };
  }
  return variants;
}

/** Only replace the native indicator if the contract paints a focus treatment. */
export function controlFocus(contract?: TokenContractV1): UiSlotStyles {
  const ring = contract?.components.items.button?.states?.['interaction=focus']?.['focus-ring'];
  const states = contract?.components.items.input?.states;
  const painted = ['valid', 'error'].every(
    (validation) => states?.[`validation=${validation}|interaction=focus`]?.root?.['border-color'],
  );
  return {
    button:
      ring?.['border-width'] && ring['border-color']
        ? { '&:focus-visible:has(> .button__focus-ring)': { outline: 'none !important' } }
        : {},
    input: {
      ...nativeInput,
      flex: 1,
      fontFeatureSettings: figmaTextFeatures,
      '&:focus-visible': painted
        ? { outline: 'none !important' }
        : { outline: '2px solid currentColor', outlineOffset: '-2px' },
    },
  };
}

export function linkGeometry(contract?: TokenContractV1): UiSlotStyles {
  return {
    root: {
      ...inlineCenter.root,
      color: contract && contractTokenVariable(contract, 'semantic.colors.content.brand-primary'),
      textDecoration: 'none',
      '&:hover, &[data-hover], &:focus-visible, &[data-focus-visible]': {
        textDecorationLine: 'underline',
        textDecorationThickness: 'var(--link-underline-thickness, auto)',
        textUnderlineOffset: '0.16em',
      },
      '&:focus-visible, &[data-focus-visible]': {
        outlineStyle: 'solid',
        // Figma specifies the focus ring as a negative inset from the link edges.
        outlineOffset: 'calc(-1 * var(--link-focus-inset, -2px))',
      },
      fontFeatureSettings: figmaTextFeatures,
    },
  };
}
