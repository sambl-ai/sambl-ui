import { actionTemplate } from './ui-code-actions';
import {
  renderNavigationTemplate,
  renderStandalonePartTemplate,
} from './ui-code-advanced-templates';
import { renderContentTemplate } from './ui-code-content-templates';
import { renderEditorTemplate } from './ui-code-editors';
import { UiCodeNeedsInputError, UiCodeSelectionError } from './ui-code-errors';
import { renderExample } from './ui-code-examples';
import { renderFieldTemplate } from './ui-code-fields';
import { nativeAttributes, renderRootCode } from './ui-code-flat';
import { checkInputs } from './ui-code-inputs';
import { actionTextPart, examplePreset } from './ui-code-presets';
import type { UiCodeApiManifest, UiCodeComponentReference } from './ui-code-reference';
import { uiCodeOwner } from './ui-code-reference';
import { emittedUiImports, runtimeCommand } from './ui-code-runtime';
import {
  checkSelection,
  checkSupportedProps,
  resolveDimensions,
  validatePartProps,
  validateParts,
  validatePublicProps,
  verifyEmittedPublicProps,
} from './ui-code-selection';
import { propAttribute, withState } from './ui-code-state';
import { renderControl, renderOverlayTemplate } from './ui-code-templates';

export { UiCodeNeedsInputError, UiCodeSelectionError } from './ui-code-errors';

export type UiCodeGeneration = {
  schemaVersion: 1;
  component: string;
  code: string;
  runtime: {
    /** Named @sambl/ui value exports used by this snippet. */
    components: string[];
    /** Scan the app for a web build using the starter contract. */
    command: string;
  };
  diagnostics: string[];
  selection: {
    size?: string;
    dimensions: Record<string, string>;
    parts: string[];
    inputs: Record<string, string>;
    props: Record<string, string>;
    partProps: Record<string, Record<string, string>>;
  };
};

const requiresCompositionInput = (
  reference: UiCodeComponentReference,
  api: NonNullable<UiCodeApiManifest['components'][string]>,
): boolean => {
  const { parts } = api;
  const supportedItem =
    parts.includes('ItemTrigger') && parts.includes('ItemContent') && parts.includes('Item');
  if (supportedItem) return false;
  return (
    !api.rootElement ||
    api.rootElement === 'li' ||
    parts.includes('Portal') ||
    parts.includes('InputRoot') ||
    parts.includes('Img') ||
    parts.includes('Graphic') ||
    parts.includes('Vector') ||
    parts.includes('List') ||
    (parts.includes('Items') && api.exportName !== 'Board') ||
    parts.includes('CloseTrigger') ||
    parts.includes('HiddenInput') ||
    parts.includes('HiddenSelect') ||
    parts.includes('Item') ||
    (parts.includes('Track') && parts.includes('Range')) ||
    (parts.includes('Control') && parts.includes('Indicator')) ||
    (parts.includes('Trigger') && parts.includes('Content')) ||
    (reference.dimensionOrder.includes('tag') && parts.includes('Heading1')) ||
    Object.hasOwn(reference.layers, 'notifications') ||
    (Object.keys(reference.layers).length === 0 && parts.length > 2)
  );
};

const normalizeShapeSelection = (
  exportName: string,
  publicProps: Record<string, string>,
  dimensions: Record<string, string>,
  partProps: Record<string, Record<string, string>>,
  diagnostics: string[],
): void => {
  if (exportName === 'Shape' && partProps.Vector?.shape && publicProps.shape) {
    if (partProps.Vector.shape !== publicProps.shape)
      throw new UiCodeSelectionError(
        `Conflicting Shape shape selections: Root.shape=${publicProps.shape} and Vector.shape=${partProps.Vector.shape}.`,
      );
    delete publicProps.shape;
    diagnostics.push(
      'Redundant Root shape omitted: the generated code renders Shape.Vector alone.',
    );
  }
  if (exportName === 'Shape' && partProps.Vector?.shape && dimensions.shape) {
    if (partProps.Vector.shape !== dimensions.shape)
      throw new UiCodeSelectionError(
        `Conflicting Shape shape selections: contract shape=${dimensions.shape} and Vector.shape=${partProps.Vector.shape}.`,
      );
    delete dimensions.shape;
    diagnostics.push(
      'Redundant contract shape omitted: the generated code renders Shape.Vector alone.',
    );
  }
};

/** Generates a JSX starting point from contract axes and a source-generated public API manifest. */
export const generateUiCode = (
  reference: UiCodeComponentReference,
  input: {
    dimensions?: Record<string, string>;
    size?: string;
    apiManifest?: UiCodeApiManifest;
    parts?: string[];
    inputs?: Record<string, string>;
    props?: Record<string, string>;
    partProps?: Record<string, Record<string, string>>;
  } = {},
): UiCodeGeneration => {
  if (uiCodeOwner(reference.name) !== reference.name) {
    throw new UiCodeSelectionError(
      `${reference.name} is a recipe, not a public import. Inspect ${uiCodeOwner(reference.name)}.`,
    );
  }
  const dimensions = {
    ...resolveDimensions(reference, input.dimensions ?? {}, input.inputs ?? {}),
  };
  checkInputs(reference.name, input.inputs ?? {});
  checkSelection(reference, dimensions, input.size);
  const api = input.apiManifest?.components[reference.name];
  const selectedParts = [...new Set(input.parts ?? [])];
  if (!input.apiManifest) {
    throw new UiCodeNeedsInputError(
      `Code generation for ${reference.name} requires the source-generated @sambl/ui API manifest. Pass --api-manifest or export a reference snapshot with publicApi.`,
    );
  }
  if (!api) {
    throw new UiCodeSelectionError(
      `${reference.name} has no public @sambl/ui export in the API manifest. Inspect another component.`,
    );
  }
  const exportName = api.exportName;
  const diagnostics: string[] = [];
  checkSupportedProps(reference, api, input.size, dimensions);
  const publicProps = { ...input.props };
  if (exportName === 'Typography') publicProps.preset ??= examplePreset(reference);
  validatePublicProps(reference, api, publicProps);
  const partProps = input.partProps ?? {};
  validatePartProps(reference, api, partProps);
  normalizeShapeSelection(exportName, publicProps, dimensions, partProps, diagnostics);
  validateParts(
    reference,
    api,
    selectedParts,
    partProps,
    input.apiManifest,
    publicProps,
    input.inputs?.example,
  );
  const router = input.inputs?.router;
  const props = [
    ...nativeAttributes(api.rootElement, router),
    ...(input.size ? [`size=${JSON.stringify(input.size)}`] : []),
    ...Object.entries(publicProps).map(([key, value]) => propAttribute(api, key, value)),
    ...reference.dimensionOrder.flatMap((axis) => {
      const value = dimensions[axis];
      return value ? [`${axis}=${JSON.stringify(value)}`] : [];
    }),
  ];
  const attributes = props.length ? ` ${props.join(' ')}` : '';
  const example = input.inputs?.example;
  const textPart = actionTextPart(reference.name);
  const template =
    renderExample(
      reference.name,
      attributes,
      example,
      selectedParts,
      dimensions.intent ?? reference.dimensionValues.intent?.[0] ?? 'neutral',
    ) ??
    actionTemplate(
      exportName,
      attributes,
      selectedParts,
      textPart ? partProps[textPart]?.preset : undefined,
      example,
    ) ??
    renderEditorTemplate(
      exportName,
      attributes,
      api,
      selectedParts,
      example,
      partProps,
      input.inputs,
      publicProps,
    ) ??
    renderStandalonePartTemplate(exportName, attributes, api, partProps) ??
    renderControl(exportName, attributes, api, partProps.Item, input.inputs, selectedParts) ??
    renderOverlayTemplate(exportName, attributes, api, selectedParts, input.inputs?.example) ??
    (exportName === 'Field'
      ? renderFieldTemplate(attributes, {
          inputs: input.inputs ?? {},
          props: publicProps,
          parts: selectedParts,
          size: input.size,
        })
      : null) ??
    renderNavigationTemplate(exportName, attributes, api, partProps, selectedParts, example) ??
    renderContentTemplate(
      reference,
      exportName,
      attributes,
      api,
      {
        ...input.inputs,
        ...(dimensions.tag ? { tag: dimensions.tag } : {}),
      },
      partProps.Item?.size,
      selectedParts,
    );
  if (!template && requiresCompositionInput(reference, api)) {
    throw new UiCodeNeedsInputError(
      `${reference.name} needs runtime data or a compound composition. Inspect context and provide the component's event/data API before generating code.`,
    );
  }
  const code = withState(
    template ?? renderRootCode(exportName, attributes, api.rootElement, api.parts, router),
    api,
    partProps,
  );
  verifyEmittedPublicProps(reference, publicProps, code);
  if (
    Object.entries(partProps).some(([part, entries]) =>
      Object.keys(entries).some((key) => api.partProps?.[part]?.[key]?.type !== 'boolean'),
    ) &&
    exportName !== 'Button' &&
    exportName !== 'FlexButton' &&
    exportName !== 'NavBar' &&
    exportName !== 'Textarea' &&
    exportName !== 'Input' &&
    exportName !== 'InlineInput' &&
    exportName !== 'Shape' &&
    exportName !== 'Chips' &&
    exportName !== 'List'
  )
    throw new UiCodeSelectionError(
      `Part prop generation for ${reference.name} requires a supported composition template.`,
    );
  return {
    schemaVersion: 1,
    component: reference.name,
    code,
    runtime: { components: emittedUiImports(code), command: runtimeCommand },
    diagnostics,
    selection: {
      size: input.size,
      dimensions,
      parts: selectedParts,
      inputs: input.inputs ?? {},
      props: publicProps,
      partProps,
    },
  };
};
