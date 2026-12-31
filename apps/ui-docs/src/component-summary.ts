import type { UiCodeReferenceSnapshot } from '@sambl/token-contract/ui-code';
export const summaryFor = (
  api: NonNullable<UiCodeReferenceSnapshot['publicApi']>['components'][string] | undefined,
): string | null => {
  if (!api) return null;
  if (api.exportName === 'Shape')
    return 'Root draws the selected mask automatically. Use Shape.Vector only when building a standalone mask.';
  if (api.exportName === 'RichIcon')
    return 'Place an icon inside Graphic. Set size and shape on Root.';
  if (api.exportName === 'Progress')
    return 'Pair the track and range with a label and a value. This upload is 65% complete.';
  if (api.exportName === 'Dropdown')
    return 'Pick a workspace action. The selected menu item updates the result next to the trigger.';
  if (api.exportName === 'Cell')
    return 'Use Content for the main label and place an Addon on either side for details or actions.';
  if (api.exportName === 'Tabs')
    return 'Use Left and Right Arrow to switch between panels. Each trigger shares its value with one panel.';
  if (api.exportName === 'Input')
    return 'Root renders the native editor between AddonStart and AddonEnd. Set editor props on Root. Add ClearTrigger inside Root to clear the value. Choose a mask to format numbers or currency.';
  if (api.exportName === 'Accordion')
    return 'Use Enter, Space or a click to expand each section. Accordion.IndicatorButton draws the indicator inside ItemTrigger.';
  if (api.exportName === 'List')
    return 'Compose rows with List.Item, using List.Item.Title and List.Item.Value for each pair.';
  if (api.exportName === 'Snackbar')
    return 'Choose an intent, then show a message with Undo. Choose connection to dismiss the restored sync status. Content and actions belong to the caller.';
  if (api.exportName === 'Toast' || api.exportName === 'NotificationProvider')
    return 'Create a toaster for the selected placement and pass it to NotificationProvider. Use Toast.Label for the message and Toast.Icon for an optional graphic.';
  if (api.exportName === 'Icon')
    return 'Browse monochrome and color icons by export name, or render a custom SVG with its own accessible name.';
  if (api.exportName === 'Image')
    return 'Choose a crop and provide meaningful alternative text. Replace the sample URL with your own asset.';
  if (api.exportName === 'NavBar')
    return 'Use the previous and next actions to change the current destination. Center controls how the title is displayed.';
  const key = api.exportName.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
  return interactionSummary(api) ?? anatomyNotes[key]?.match(/^.*?\.(?=\s|$)/)?.[0] ?? null;
};
function interactionSummary(
  api: NonNullable<UiCodeReferenceSnapshot['publicApi']>['components'][string],
) {
  const parts = new Set(api.parts);
  if (api.exportName === 'Chips')
    return 'Choose a category with the arrow keys or a click. Root.size and Root.intent apply to every item unless the item sets its own value.';
  if (api.exportName === 'Field')
    return 'Wrap an Input, InlineInput or Textarea in Field.Control. Choose a field example and configure its label, messages and controls independently.';
  if (api.exportName === 'Radio')
    return 'Choose one billing cycle. The surrounding item connects your text to its native radio input.';
  if (api.exportName === 'Checkbox')
    return 'Toggle one preference with Space or click its text. Use Checkbox.Indicator for the checkmark. Add a second indicator with indeterminate for a mixed-state dash.';
  if (api.exportName === 'Select')
    return 'Click the label or trigger to open the team list. Use the arrow keys and Enter to choose a team.';
  if (parts.has('Label') && parts.has('Control'))
    return 'A labeled control with native value handling and composed helper or error text.';
  if (parts.has('CloseTrigger') && parts.has('Backdrop'))
    return 'Open the dialog, then press Escape to dismiss it and return focus to the trigger.';
  if (api.rootElement === 'button')
    return 'Trigger an action through a native button with click, Enter, and Space support.';
  if (api.rootElement === 'a') return 'Navigate with a semantic link and an accessible name.';
  if (api.rootElement === 'nav') return 'Group destinations in a named navigation landmark.';
  return null;
}

const dialogNote =
  'Use Trigger to open. Put Backdrop and Positioner in Portal. Place Content inside Positioner. Title names the dialog. Compose Header, Body and Footer with your own actions. CloseTrigger closes and restores focus. For a controlled dialog pass open and update it from onOpenChange. Use defaultOpen only for an initial state.';
export const anatomyNotes: Record<string, string> = {
  accordion:
    'Root tracks an array of expanded item values. Give each Item a unique Item.value, a keyboard-accessible ItemTrigger in a heading and matching ItemContent. Enable collapsible to close the last item. Pass value and onValueChange to manage expansion outside the accordion.',
  badge:
    'Show a short status or count. Place Label inside Content and place Icon before or after Label. Use intent and variant to distinguish statuses. Change the children when the count or status changes.',
  board:
    'Group related content on one surface. Place rows inside Items or supply your own children. The parent controls ordering and any actions inside the board.',
  breadcrumbs:
    'Show the path to the current page. Place ordered Item elements in List, set Link.href for each ancestor and Current with aria-current="page" for the final item. Supply a decorative ItemSeparator between links.',
  button:
    'Place Label and Icon directly inside Root. Pass a single icon as a child or use the as prop on Icon. The SVG receives the recipe dimensions directly. Its own size overrides them. Label sets the text style and vertical spacing. In a narrow button only the label shortens with an ellipsis. Use Label.preset to override the text style. Root groups its children automatically. A leading icon with a label adds space at the end, a trailing icon at the start, and two icons on both sides. A label alone or an icon alone adds no extra space. For an icon-only button, omit Label and give Root an accessible name. Set loading while an action is pending.',
  cell: 'Build one row around Content. Addon can hold arbitrary leading or trailing children. Provide any links, buttons and event handlers at the call site.',
  'character-count':
    'Show the current text length and limit. Inside a field the counter follows its native value and maxLength. Set count, total or error to override the corresponding field value, or use them on their own. The counter does not enforce a limit.',
  checkbox:
    'Place Control inside Root. Use <Checkbox.Indicator /> for the default mark or pass SVG children to customize it. Place the text beside Control. Root includes the native checkbox. Pass checked and onCheckedChange for a controlled preference, or defaultChecked for the initial state.',
  'flex-button':
    'Set Content.preset to style text. Put Icon before or after the text. Supply other children directly. For an icon-only action give Root an aria-label. Pass onClick to Root and set disabled or loading when activation is unavailable. Its width follows the surrounding layout.',
  fullscreen: dialogNote,
  modal: dialogNote,
  popup: dialogNote,
  icon: 'A standalone icon defaults to 1em. An icon part applies the component’s width and height directly to the SVG. Pass one icon as a child or pass its component to as. Set size on the icon to override its dimensions. For a custom glyph, supply a viewBox and children. Give meaningful graphics a title or accessible name and hide decorative ones from assistive technology.',
  image:
    'Set aspectRatio on Root. Pass src and alt to Img. Fallback supplies a placeholder while the image loads or after a failed request. Changing src starts a new request.',
  'inline-input':
    'Root renders the native editor and scales its text to fit. AddonStart and AddonEnd sit on either side. Set native input props, mask, symbolPlacement and value callbacks on Root. A matches a letter and 9 matches a digit in pattern masks. Use showMask to display the remaining pattern while typing. Both addon render functions receive intlUnit and the resolved symbolPlacement.',
  input:
    'Root renders the native editor between AddonStart and AddonEnd. Set native input props, value callbacks, mask and symbolPlacement on Root. A pattern mask such as AA-9999 formats typed text; showMask displays its unfilled slots. Add ClearTrigger inside Root to clear the value, or use Field for a label and validation. Both addon render functions receive the localized symbol as intlUnit and the resolved symbolPlacement.',
  box: 'Wrap content in a single element with style props. Use as to choose the semantic element. Children and their interaction remain under application control.',
  flex: 'Arrange children along a flexible main axis. Change flexDirection, gap or flexWrap to adapt the layout without changing the order of keyboard focus.',
  hstack:
    'Arrange siblings in a horizontal row. Set gap to control the distance between them and flexWrap to allow another line where space is limited.',
  vstack:
    'Arrange siblings in a vertical stack. Use gap for row spacing and alignItems to control horizontal alignment.',
  link: 'Pass href and descriptive text directly to Link. The link shows an underline on hover and a focus ring for keyboard navigation. Use asChild to style a router link.',
  list: 'Group related rows in a list. Nest Item under Root. Give Item.Title and Item.Value their content. Set Item.size to override Root.size for one row. Add actual links or actions to interactive rows.',
  loader:
    'Indicate ongoing work with a Track and Indicator. Supply an accessible status near the loader and remove the loader when work ends. Use Progress when the amount completed is known.',
  markdown:
    'Render structured content with heading, paragraph and image parts. Choose the heading level for the document hierarchy. Pass trusted React children and an image alternative. This component does not parse untrusted Markdown.',
  'notification-provider':
    'Create one stable store with createToaster. Pass it to NotificationProvider and render each notification in the children callback. Call toaster.create and keep its returned ID for toaster.update or toaster.dismiss. The placement and timing options belong to the store.',
  pimple:
    'Mark a small status change with a dot. Add Label when the size supports text. Provide an accessible status elsewhere if color alone would carry the message.',
  progress:
    'Display completion by placing Range within Track. Set a label and use value for measured progress, or null for indeterminate work. ValueText reflects the current percentage.',
  radio:
    'Group mutually exclusive items under Root. Give each Item a distinct Item.value and a label next to ItemControl. Indicator renders an SVG dot only for the selected item. Pass an Icon, an SVG, or a path as children to replace the dot. Root size controls the icon size. Use flexDirection and flexWrap for layout. Control selection with value and onValueChange or set defaultValue.',
  'rich-icon':
    'Build a masked tile around a glyph, image or supplied slot. Put Graphic inside MaskedContent. Root sets the size and shape. Supply the icon and its accessible meaning from the application.',
  'segmented-control':
    'Choose one view at a time. Assign each Item a unique Item.value. Put Item.Label inside Item.Content and wrap both in Item.Control. Root accepts value with onValueChange or a starting defaultValue. Indicator follows the active segment.',
  'semantic-text':
    'Pass the text directly to SemanticText. Choose a variant for the typography and spacing. Use as to choose the element for the document structure.',
  separator:
    'Separate adjacent groups of content. Set direction to horizontal or vertical. Use a decorative separator only when the surrounding structure already communicates the division.',
  shape:
    'Set shape on Root to change its mask. Use Vector for a standalone vector shape. Provide the fill through a color token and keep decorative shapes out of the accessibility tree.',
  skeleton:
    'Reserve space for content during loading. Set dimensions on Surface and replace it with the real content when ready. Announce loading once for the containing region.',
  slider:
    'Adjust a number within min and max in increments of step. Put Range in Track and give each Thumb an index and HiddenInput. Root accepts an array via value or defaultValue. Update external state from onValueChange.',
  snackbar:
    'Put optional imagery and MessageGroup next to each other inside Content. TextList holds Message and Description. Supply actions, including Undo, from the application. Use CloseTrigger to dismiss without applying an action.',
  switch:
    'Turn a setting on or off. Put Thumb in Control and include HiddenInput. Name the switch with Label. Update checked in onCheckedChange for a controlled setting, or start with defaultChecked.',
  'tab-bar':
    'Group navigation links in Groups, Group and Items. Put ItemIcon next to ItemContent, and set Item.flexDirection to row or column to place the icon beside or above the label. Pass a destination through Item.href. Set selected on the current link to mark it with aria-current. Your router owns the destination.',
  tabs: 'Match Trigger.value in List with Content.value on the corresponding panel. Root selects the panel by value or defaultValue and reports changes through onValueChange. Arrow keys move between triggers.',
  tappable:
    'Make custom content into an action. Supply a visible label or aria-label and handle onClick on Tappable. Choose asChild to reuse a single existing interactive element.',
  textarea:
    'Root renders the native textarea between AddonStart and AddonEnd. Set native textarea props, mask, symbolPlacement and value callbacks on Root. Use showMask with a pattern mask to display unfilled slots while typing. Set rows for a fixed height, add maxRows to grow until scrolling is needed, or set autoResize for unlimited growth. Addons align to the first line; set alignSelf on either part to change its position. Use Field for a label and validation.',
  toast:
    'Show a temporary status from the provider callback. Place Label inside Root. Add Icon before Label to include a graphic. A leading icon adds space after the label automatically. Use the store ID to update or dismiss that notification.',
  tooltip:
    'Give Trigger one focusable child. Place Content inside Positioner and Portal. Panel and Text describe the target. Root handles focus and hover. Set openDelay in milliseconds (0 opens immediately) and positioning.placement for a preferred side. Pair Arrow and ArrowTip inside Content. Set open with onOpenChange to coordinate visibility externally.',
  typography:
    'Choose a preset from the current project. Set the same preset directly on a text part such as Button.Label. Individual style props take precedence. Use as to change the semantic element without changing its appearance. Use SemanticText for a project variant that includes text spacing.',
  select:
    'Label activates Trigger. HiddenSelect submits the value with the form. Use a collection for labels and typeahead. ItemGroupLabel names each group of options. CustomItem uses the select-custom-item recipe. The custom example pairs a team avatar and member count with CustomItemText for the accessible name. In the loading example the collection disables one busy option and its row shows a Loader. The controlled example manages open and value separately.',
  dropdown:
    'Use Trigger with asChild for your own button. Pass positioning to Root. Content provides the surface and Item supplies focus, selection and typeahead. Set Item.value and Item.valueText for complex children. Use Ark UI’s optional ItemGroup and ItemGroupLabel to name a set of actions. Separator draws a line between sections. The custom example controls opening and handles actions with onSelect.',
  chips:
    'Root starts in single selection. Enable multiple to toggle each category independently. Switching back keeps the first selected value. Use defaultValue for initial selection or value and onValueChange to control the selected categories. Root disabled blocks every item. Use Item.disabled to disable one option. Items lays out the choices. Each Item needs a unique Item.value and inherits size and intent from Root when its recipe supports them. Choose brand or neutral on Root. Set Item.intent to override Root.intent. The examples show how to override size, intent or backgroundColor on one item. Item.Content supplies the matching text color for a custom background. Use layout="wrap" or "single-row". Use Item.Icon and Item.Label for custom children.',
  'nav-bar':
    'Use Start and End for your own buttons. Omit an unused area to collapse it, or render a sized empty area to reserve space. Center.variant defaults to centered text. Prominent aligns the heading with the start, custom delegates the content to you, and empty reserves the center when no children are supplied.',
  field:
    'Place Input.Root, InlineInput.Root or Textarea.Root inside Field.Control. Set disabled, readOnly, required and error on Field.Root. The editor inherits these values through context. Set an Intl unit on Input.Root and use Input.AddonStart or Input.AddonEnd to position it. Use the label text for any visible required marker. Put Label and LabelEnd inside LabelRow. If you omit Label, give the editor an accessible name with aria-label. Supporting, SupportingStart and SupportingEnd accept content or a function of the current value, count, maxLength, invalid state and original error object. SupportingStart links the hint or error to the editor. CharacterCount follows the value and maxLength. Place text or an icon in ClearTrigger, or use asChild with your own button. Set visible to control when it appears.',
};
export function loadingNote(component: string) {
  if (component === 'input') {
    return 'Set loading to show progress while the input stays editable. Supply loadingIndicator to replace the spinner.';
  }
  return 'Set loading to block activation and show a spinner. Use loadingIndicator to replace the spinner with your own content. Set loadingLabel to name the busy button for screen readers. An explicit aria-label takes precedence.';
}
