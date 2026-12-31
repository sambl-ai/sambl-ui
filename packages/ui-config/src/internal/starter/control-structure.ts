import type { TokenContractV1 } from '@sambl/token-contract';
import type { UiConfig } from '../../types';
import { contractTokenVariable } from '../token-css';
import { chipsStructure } from './control-chips';
import { fieldShellStructure } from './control-field';
import {
  actionLoaderVariants,
  centeredIcon,
  containedAction,
  controlFocus,
  figmaTextFeatures,
  inlineCenter,
  inputLoaderVariants,
  inputStates,
  interactiveControl,
  linkGeometry,
  nativeInput,
  segmentCornerVariants,
  segmentedContainerVariants,
  selectionControl,
  tappableMotion,
} from './control-geometry';
import { sliderStructure } from './control-slider';
import { textareaStructure } from './control-textarea';
import { controlTypography, inlineInputTypography } from './control-typography';
import { addonIcon, editorSelectors, editorSlots, maskLayout } from './editor-layers';

const actionStates = {
  interaction: { disabled: '&:disabled:not([data-loading]), &[data-disabled]:not([data-loading])' },
} as const;
const actionInteraction = {
  '&[data-loading] [data-sambl-root="loader"]': {
    width: 'var(--sambl-action-icon-size)',
    height: 'var(--sambl-action-icon-size)',
  },

  cursor: 'pointer',
  '&:disabled, &:disabled *, &[data-disabled], &[data-disabled] *, &[data-loading], &[data-loading] *':
    { cursor: 'default' },
} as const;

export function createControlStructure(
  contract?: TokenContractV1,
): NonNullable<UiConfig['components']> {
  const focus = controlFocus(contract);
  return {
    'shared-field-shell': fieldShellStructure,
    button: {
      typography: { label: controlTypography(contract, 'button', 'accent') },
      variants: { size: actionLoaderVariants(contract, 'button') },
      stateSelectors: actionStates,
      base: {
        ...containedAction,
        // Let only the label shrink. The icons and opposite-edge compensation keep their size.
        content: { ...containedAction.content, minWidth: 0, overflow: 'visible' },
        label: {
          display: 'block',
          minWidth: 0,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        },
        root: { ...containedAction.root, ...focus.button, ...actionInteraction },
      },
    },
    'flex-button': {
      typography: { content: controlTypography(contract, 'flex-button', 'accent') },
      variants: { size: actionLoaderVariants(contract, 'flex-button') },
      stateSelectors: actionStates,
      base: {
        root: {
          ...inlineCenter.root,
          position: 'relative',
          appearance: 'none',
          background: 'transparent',
          border: 0,
          padding: 0,
          font: 'inherit',
          color: 'inherit',
          ...actionInteraction,
        },
        content: {
          display: 'inline-flex',
          alignItems: 'center',
          fontFeatureSettings: figmaTextFeatures,
        },
        icon: centeredIcon,
      },
    },
    tappable: {
      base: {
        root: {
          ...inlineCenter.root,
          ...tappableMotion(contract).root,
          appearance: 'none',
          background: 'transparent',
          border: 0,
          padding: 0,
          font: 'inherit',
          color: 'inherit',
          cursor: 'pointer',
        },
      },
    },
    link: {
      slots: { icon: 'root', underline: 'root', 'focus-ring': 'root' },
      layerSelectors: { icon: '& > svg:where(:not([width]):not([height]))' },
      propertyMap: {
        underline: { height: '--link-underline-thickness' },
        'focus-ring': {
          padding: '--link-focus-inset',
          'border-width': 'outline-width',
          'border-color': 'outline-color',
        },
      },
      typography: { root: 'semantic.typography.semantic.paragraph-m.default' },
      base: linkGeometry(contract),
    },
    chip: {
      typography: { content: controlTypography(contract, 'chip', 'default') },
      stateSelectors: {
        selection: { selected: '&[data-state="on"]', unselected: '&[data-state="off"]' },
      },
      base: containedAction,
    },
    chips: chipsStructure(contract),
    input: {
      slots: { ...editorSlots, icon: 'addon' },
      layerSelectors: { ...editorSelectors, icon: addonIcon },
      stateSelectors: inputStates,
      typography: { value: controlTypography(contract, 'input', 'default') },
      variants: { size: inputLoaderVariants(contract) },
      base: {
        root: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxSizing: 'border-box',
          borderStyle: 'solid',
          width: '100%',
          ...maskLayout(contract),
        },
        value: { padding: 0, ...focus.input },
      },
    },
    'inline-input': {
      slots: { value: 'root', placeholder: 'root', cursor: 'root', mask: 'root' },
      layerSelectors: editorSelectors,
      stateSelectors: inputStates,
      typography: { root: inlineInputTypography(contract) },
      base: {
        root: {
          ...nativeInput,
          ...maskLayout(contract),
          display: 'inline-flex',
          textAlign: 'start',
          fontFeatureSettings: figmaTextFeatures,
          '&[data-sambl-inline-field]': {
            alignItems: 'center',
            width: 'fit-content',
            maxWidth: '100%',
            minHeight: '1lh',
          },
          '&[data-sambl-inline-field] [data-sambl-inline-control]': {
            width: 'auto',
            flex: '1 1 auto',
            fieldSizing: 'content',
          },
        },
      },
    },
    textarea: textareaStructure(contract),
    checkbox: { base: selectionControl },
    radio: { base: selectionControl },
    switch: {
      stateSelectors: {
        activation: { on: '&[data-state="checked"]', off: '&[data-state="unchecked"]' },
      },
      base: {
        interactive: interactiveControl,
        root: {
          ...inlineCenter.root,
          position: 'relative',
          justifyContent: 'flex-start',
          borderStyle: 'solid',
          flexShrink: 0,
          '&[data-state="checked"]': { justifyContent: 'flex-end' },
        },
        knob: { display: 'block', flexShrink: 0 },
      },
    },
    segment: {
      typography: { content: controlTypography(contract, 'segment', 'accent') },
      stateSelectors: {
        selection: {
          selected: '&[data-state="checked"]',
          unselected: '&[data-state="unchecked"]',
        },
      },
      variants: { size: segmentCornerVariants(contract) },
      base: {
        ...containedAction,
        root: {
          ...containedAction.root,
          width: '100%',
          minWidth: 0,
          '&:nth-child(1 of [data-sambl-root="segment"]):not(:nth-last-child(1 of [data-sambl-root="segment"]))':
            {
              borderStartEndRadius: 0,
              borderEndEndRadius: 0,
            },
          '&:not(:nth-child(1 of [data-sambl-root="segment"])):not(:nth-last-child(1 of [data-sambl-root="segment"]))':
            {
              borderRadius: 0,
            },
          '&:nth-last-child(1 of [data-sambl-root="segment"]):not(:nth-child(1 of [data-sambl-root="segment"]))':
            {
              borderStartStartRadius: 0,
              borderEndStartRadius: 0,
            },
        },
        content: { ...containedAction.content, flexShrink: 0 },
        label: { ...containedAction.label, flexShrink: 0 },
        control: { display: 'contents' },
      },
    },
    'segmented-control': {
      variants: { size: segmentedContainerVariants(contract) },
      base: {
        root: {
          display: 'flex',
          alignItems: 'stretch',
          boxSizing: 'border-box',
          borderStyle: 'solid',
          '& > [data-sambl-root="segment"]': { flex: 1, minWidth: 0, display: 'flex' },
        },
      },
    },
    tab: {
      typography: { content: controlTypography(contract, 'tab', 'accent') },
      stateSelectors: {
        selection: { selected: '&[data-selected]', unselected: '&:not([data-selected])' },
      },
      base: {
        container: { display: 'flex', flexDirection: 'column', alignItems: 'stretch' },
        list: {
          display: 'flex',
          alignItems: 'stretch',
          gap: contract ? (contractTokenVariable(contract, 'core.space.400') ?? 0) : 0,
        },
        root: {
          ...inlineCenter.root,
          position: 'relative',
          flexShrink: 0,
          appearance: 'none',
          border: 0,
          padding: 0,
          background: 'transparent',
          color: 'inherit',
          font: 'inherit',
          '&[data-selected] [data-sambl-tab-indicator]': { display: 'block' },
        },
        content: {
          display: 'inline-flex',
          alignItems: 'center',
          position: 'relative',
          fontFeatureSettings: figmaTextFeatures,
        },
        icon: centeredIcon,
        'focus-ring': { position: 'absolute', inset: '-2px', pointerEvents: 'none' },
        indicator: { position: 'absolute', insetInline: 0, bottom: 0, display: 'none' },
        separator: {
          display: 'block',
          height: '1px',
          width: '100%',
          backgroundColor: contract
            ? contractTokenVariable(contract, 'semantic.colors.border.neutral-secondary')
            : undefined,
        },
      },
    },
    'progress-bar': {
      base: {
        root: { position: 'relative', display: 'block', overflow: 'hidden', width: '100%' },
        indicator: { display: 'block', height: '100%' },
      },
    },
    slider: sliderStructure(contract),
  };
}
