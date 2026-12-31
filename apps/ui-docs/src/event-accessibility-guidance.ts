import type { UiCodeReferenceSnapshot } from '@sambl/token-contract/ui-code';

type PublicComponent = NonNullable<UiCodeReferenceSnapshot['publicApi']>['components'][string];

export type Guidance = { topic: string; instruction: string };

function specialGuidance(api: PublicComponent): Guidance[] {
  const parts = new Set(api.parts);
  const has = (...names: string[]) => names.every((name) => parts.has(name));
  const guidance: Guidance[] = [];
  if (api.exportName === 'Chips')
    guidance.push({
      topic: 'Selection',
      instruction:
        'Use the arrow keys to focus an item and Enter or Space to select it. With multiple enabled, each item toggles independently. When changing back to single, handle onValueChange to keep only the first selected value.',
    });
  if (api.exportName === 'Tooltip') {
    guidance.push({
      topic: 'Root positioning',
      instruction:
        'Set positioning={{ placement: "right-start" }} on Tooltip.Root. Choose top, right, bottom or left, optionally aligned with -start or -end. The default is bottom. The positioner can change sides when space is limited. See positioning.placement for all supported placements. Hover or focus the trigger to open, then press Escape to close. Keep focus on the trigger and use the tooltip for supplementary text.',
    });
  }
  if (api.exportName === 'NotificationProvider') {
    guidance.push({
      topic: 'Toaster lifecycle',
      instruction:
        'Create a toaster with createToaster, choose its placement, and pass the same instance to NotificationProvider. Call toaster.create from an event handler. Render each item as a Toast or Snackbar in the provider callback.',
    });
    guidance.push({
      topic: 'Announcements',
      instruction:
        'Give each notification a concise title and optional description so its status is understandable without color or motion. Keep dismissal available for persistent messages.',
    });
  } else if (api.exportName === 'Toast') {
    guidance.push({
      topic: 'Live status',
      instruction:
        'Use Label for a concise status announcement. Hide decorative artwork in Icon with aria-hidden. Use Snackbar for messages that need a user action.',
    });
  } else if (has('ActionTrigger', 'CloseTrigger', 'Message')) {
    guidance.push({
      topic: 'Notification action',
      instruction:
        'Render this notification through NotificationProvider. Put an accessible action name on ActionTrigger and use CloseTrigger for keyboard-accessible dismissal.',
    });
    guidance.push({
      topic: 'Live status',
      instruction: 'Use Message and Description for a short status announcement.',
    });
  }

  if (has('Img', 'Fallback')) {
    guidance.push({
      topic: 'Image alternative',
      instruction:
        'Give Img a meaningful alt value, or alt="" when the image is decorative. Fallback appears while loading or after an error; its loading text is hidden from assistive technology.',
    });
    guidance.push({
      topic: 'Load events',
      instruction:
        'Handle Img onLoad and onError when the surrounding UI needs to react. The component updates its load status before invoking those handlers.',
    });
  }

  if (has('Heading1', 'Heading2', 'Paragraph', 'Image')) {
    guidance.push({
      topic: 'Document structure',
      instruction:
        'Choose Heading1–Heading5 and Paragraph to match the document hierarchy. These parts render semantic heading and paragraph tags; visual tag variants do not replace heading order.',
    });
    guidance.push({
      topic: 'Embedded images',
      instruction:
        'Provide src and meaningful alt on Image, or alt="" for decoration. Handle Image.onLoad or Image.onError when the document needs those events.',
    });
  }

  if (api.exportName === 'Slider') {
    guidance.push({
      topic: 'Value change',
      instruction:
        'Set value or defaultValue on Root and handle onValueChange for user input. Keep HiddenInput for form participation and give each Thumb an accessible name.',
    });
    guidance.push({
      topic: 'Slider keyboard',
      instruction:
        'Focus Thumb; Arrow keys adjust the value, while Home and End move to the limits. Label and ValueText help explain the current setting.',
    });
  } else if (api.exportName === 'Tabs') {
    guidance.push({
      topic: 'Selected tab',
      instruction:
        'Set value or defaultValue on Root and handle onValueChange. Give each Trigger and Content the same value inside List and Root so the active tab controls its panel.',
    });
    guidance.push({
      topic: 'Tab keyboard',
      instruction:
        'Use Arrow keys within the tablist to move between tabs; Home and End reach the first and last tab. Preserve the Trigger and Content relationship and visible focus.',
    });
  }

  if (api.exportName === 'Checkbox' || api.exportName === 'Switch') {
    guidance.push({
      topic: 'Checked state',
      instruction:
        'Use checked/defaultChecked and onCheckedChange on Root. Place visible text inside the root label or supply aria-label. Space toggles the native input.',
    });
  }

  if (api.exportName === 'Field') {
    guidance.push({
      topic: 'Password visibility',
      instruction:
        'Use a Button in Input.AddonEnd. Keep aria-pressed in sync with the input type. Disable the action for a disabled or read-only field.',
    });
  }

  return guidance;
}

function choiceGuidance(has: (...parts: string[]) => boolean, guidance: Guidance[]) {
  if (has('HiddenSelect', 'Item')) {
    guidance.push({
      topic: 'Selection',
      instruction:
        'Keep Item parts in the select Content and use HiddenSelect for form submission. Give Trigger a label; use Root value/onValueChange for selection and preserve Arrow key navigation.',
    });
  } else if (has('Item.Control', 'Item.Label')) {
    guidance.push({
      topic: 'Choice',
      instruction:
        'Place Item.Label inside Item.Control. Use Root value and onValueChange to manage selection. Arrow keys move focus between options.',
    });
  } else if (has('Item', 'ItemControl')) {
    guidance.push({
      topic: 'Choice',
      instruction:
        'Keep each ItemControl with its Item label. Use Root value/onValueChange; preserve Arrow key selection and focus behavior.',
    });
  }
}

export function eventAccessibilityGuidance(api: PublicComponent | undefined): Guidance[] {
  if (!api) return [];
  const parts = new Set(api.parts);
  const has = (...names: string[]) => names.every((name) => parts.has(name));
  const guidance: Guidance[] = [];

  if (api.rootElement === 'button') {
    guidance.push({
      topic: 'Action',
      instruction: `Pass onClick to ${parts.has('Root') ? 'Root' : api.exportName} for actions. The native button supports Enter and Space. Keep a visible focus state and use disabled for unavailable actions.`,
    });
  } else if (api.rootElement === 'a') {
    guidance.push({
      topic: 'Navigation',
      instruction:
        'Supply href and an accessible link name. Use onClick when navigation needs additional handling.',
    });
  } else if (api.rootElement === 'textarea') {
    guidance.push({
      topic: 'Text entry',
      instruction:
        'Associate a label with the textarea, handle onInput or onChange and pass value or defaultValue to the control.',
    });
  } else if (api.rootElement === 'ul') {
    guidance.push({
      topic: 'List ownership',
      instruction:
        'Place Item parts inside Root so the list owns its list items. Add actions only with semantic buttons or links inside an item.',
    });
  } else if (api.rootElement === 'li') {
    guidance.push({
      topic: 'List ownership',
      instruction:
        'Render this item inside a semantic list. Put navigation or actions in its Link or another interactive child.',
    });
  } else if (api.rootElement === 'nav') {
    guidance.push({
      topic: 'Navigation landmark',
      instruction:
        'Give the navigation region an accessible name when the page has multiple navigation landmarks. Use links for destinations.',
    });
  }

  if (has('ItemTrigger', 'ItemContent')) {
    guidance.push({
      topic: 'Disclosure',
      instruction:
        'Nest ItemTrigger and ItemContent in the same Item. Click or press Enter/Space on the trigger to change its expanded state; the trigger exposes aria-expanded and controls its content.',
    });
  } else if (has('Trigger', 'Content') && !parts.has('List')) {
    guidance.push({
      topic: 'Open state',
      instruction:
        'Pass open and onOpenChange to Root to control visibility from your application. Use defaultOpen for an initial value without controlling later changes.',
    });
  }

  if (has('Portal', 'Content') && api.exportName !== 'Tooltip') {
    guidance.push({
      topic: 'Focus and dismissal',
      instruction: has('Backdrop', 'CloseTrigger')
        ? 'Keep interactive content in the portal, provide a title, and offer CloseTrigger. Support Escape dismissal and return focus to Trigger when the overlay closes.'
        : 'Keep portal content reachable by keyboard. Support Escape dismissal and return focus to Trigger when the popup closes.',
    });
  }

  if (has('Label', 'Control') || has('Label', 'Input') || has('Label', 'Textarea')) {
    guidance.push({
      topic: 'Field labeling',
      instruction:
        'Render Label with the field control so its accessible name is preserved. Associate helper and error text with the control and expose required/invalid state when applicable.',
    });
  } else if (has('Root', 'AddonStart', 'AddonEnd', 'ClearTrigger')) {
    guidance.push({
      topic: 'Input control',
      instruction:
        'Give Root an accessible name with a label or aria-label. Handle onChange on Root. For masks, describe the expected format with aria-describedby. The visual hint is hidden from assistive technology. Use AddonStart and AddonEnd for adjacent content and give ClearTrigger an accessible name.',
    });
  }

  choiceGuidance(has, guidance);

  if (api.exportName === 'Board') {
    guidance.push({
      topic: 'Presentation',
      instruction:
        'Root and Items arrange content. Add semantic buttons, links, or form controls inside the board when an interaction is needed; layout does not create an action.',
    });
  } else if (has('Root', 'Vector') && api.rootElement === 'span') {
    guidance.push({
      topic: 'Graphic',
      instruction:
        'Use the vector as decoration with aria-hidden, or provide an accessible name when the graphic conveys information. The shape does not create an action.',
    });
  }

  guidance.push(...specialGuidance(api));

  if (guidance.length === 0) {
    guidance.push({
      topic: 'Semantics',
      instruction:
        'Keep the rendered element’s native semantics. Put event handlers and accessible names on the actual interactive child, when one is composed.',
    });
  }
  return guidance;
}
