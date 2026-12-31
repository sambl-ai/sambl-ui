export { supportsExampleParts } from '../agent/ui-code-examples';
export { fieldPartOptions, renderFieldPreview } from '../agent/ui-code-fields';
export { sliderSettings, sliderTemplate } from '../agent/ui-code-slider';

import { migrateReferenceCategories } from '../agent/ui-code-categories';
import { compositionExamples } from '../agent/ui-code-examples';
import { optionalUiParts } from '../agent/ui-code-parts';

export { compatibleUiParts, uiPartCombinations } from '../agent/ui-code-parts';
export { compositionExamples, migrateReferenceCategories, optionalUiParts };

import {
  generateUiCode,
  UiCodeNeedsInputError,
  UiCodeSelectionError,
} from '../agent/ui-code-generate';
import {
  createUiCodeReferenceSnapshot,
  getUiCodeComponent,
  linkedPart,
  type UiCodeComponentReference,
  type UiCodeComponentSection,
  type UiCodeReferenceSnapshot,
  uiCodeOwner,
  uiCodeRecipeParts,
} from '../agent/ui-code-reference';
import { searchComponents } from '../agent/ui-code-search';
import { checkSelection } from '../agent/ui-code-selection';
import type { TokenContractV1 } from '../contracts';
import { invalidChipAxes } from '../internal/chip-axes';

export type { UiCodeGeneration } from '../agent/ui-code-generate';
export type {
  UiCodeApiManifest,
  UiCodeComponentReference,
  UiCodeComponentSection,
  UiCodeComponentSummary,
  UiCodeReferenceSnapshot,
} from '../agent/ui-code-reference';
export { listUiCodeComponents, matchUiCodeParts } from '../agent/ui-code-search';
export {
  createUiCodeReferenceSnapshot,
  generateUiCode,
  getUiCodeComponent,
  UiCodeNeedsInputError,
  UiCodeSelectionError,
  uiCodeOwner,
  uiCodeRecipeParts,
};

export type UiCodeRequest = {
  schemaVersion: 1;
  action: 'search' | 'context' | 'code';
  query?: string;
  component?: string;
  section?: UiCodeComponentSection;
  uiVersion?: string;
  selection?: {
    size?: string;
    dimensions?: Record<string, string>;
    parts?: string[];
    inputs?: Record<string, string>;
    props?: Record<string, string>;
    partProps?: Record<string, Record<string, string>>;
  };
};

export type UiCodeDiagnostic = { code: string; message: string };

export type UiCodeResult = {
  schemaVersion: 1;
  action: UiCodeRequest['action'];
  ok: boolean;
  data?: unknown;
  diagnostics: UiCodeDiagnostic[];
};

export type UiCodeModel = TokenContractV1 | { contract: TokenContractV1 } | UiCodeReferenceSnapshot;

const isSnapshot = (model: UiCodeModel): model is UiCodeReferenceSnapshot =>
  'kind' in model && model.kind === 'sambl-ui-code-reference';

const toSnapshot = (model: UiCodeModel): UiCodeReferenceSnapshot => {
  if (isSnapshot(model)) return migrateReferenceCategories(model);
  return createUiCodeReferenceSnapshot('contract' in model ? model.contract : model);
};

const fail = (request: UiCodeRequest, code: string, message: string): UiCodeResult => ({
  schemaVersion: 1,
  action: request.action,
  ok: false,
  diagnostics: [{ code, message }],
});

const findComponent = (
  snapshot: UiCodeReferenceSnapshot,
  name: string,
  section: UiCodeComponentSection,
): UiCodeComponentReference | undefined =>
  snapshot.components.find((component) => component.name === name && component.section === section);

const findRequestedComponent = (
  snapshot: UiCodeReferenceSnapshot,
  name: string,
  section?: UiCodeComponentSection,
): UiCodeComponentReference | undefined => {
  const primary = findComponent(snapshot, name, section ?? 'items');
  if (primary || section) return primary;
  return (
    findComponent(snapshot, name, 'library') ??
    (snapshot.publicApi?.components[name] ? findComponent(snapshot, name, 'shared') : undefined)
  );
};

function generateRequestedCode(
  component: UiCodeComponentReference,
  request: UiCodeRequest,
  snapshot: UiCodeReferenceSnapshot,
) {
  // A shared recipe can be inspected independently, but JSX renders the public item.
  const item =
    component.section === 'shared' ? findComponent(snapshot, component.name, 'items') : undefined;
  if (item) checkSelection(component, request.selection?.dimensions ?? {}, request.selection?.size);
  const generation = generateUiCode(item ?? component, {
    dimensions: request.selection?.dimensions,
    size: request.selection?.size,
    parts: request.selection?.parts,
    inputs: request.selection?.inputs,
    props: request.selection?.props,
    partProps: request.selection?.partProps,
    apiManifest: snapshot.publicApi,
  });
  const diagnostics = generation.diagnostics.map((message) => ({
    code: message.startsWith('Redundant ') ? 'REDUNDANT_SELECTION' : 'API_UNVERIFIED',
    message,
  }));
  if (item)
    diagnostics.push({
      code: 'PUBLIC_ITEM_RECIPE',
      message: `JSX uses items.${item.name}. The shared.${item.name} recipe cannot be rendered independently.`,
    });
  return { generation, diagnostics };
}

function validateRequest(request: UiCodeRequest, snapshot: UiCodeReferenceSnapshot) {
  const issue = snapshot.components.map(invalidChipAxes).find(Boolean);
  if (issue) return fail(request, 'INVALID_CONTRACT', issue);
  if (request.component && uiCodeOwner(request.component) !== request.component) {
    return fail(
      request,
      'COMPONENT_NOT_FOUND',
      `${request.component} is a recipe key. Inspect the public ${linkedPart(request.component)?.path ?? uiCodeOwner(request.component)} composition.`,
    );
  }
  if (request.uiVersion && snapshot.publicApi?.package?.version !== request.uiVersion) {
    return fail(
      request,
      'UI_VERSION_MISMATCH',
      `UI reference targets @sambl/ui ${snapshot.publicApi?.package?.version ?? '(unknown)'}, expected ${request.uiVersion}.`,
    );
  }

  return undefined;
}

/** Pure request handler for local CLI, web exports and external MCP adapters. */
export const runUiCode = (request: UiCodeRequest, model: UiCodeModel): UiCodeResult => {
  if (request.schemaVersion !== 1) {
    return fail(request, 'SCHEMA_VERSION_UNSUPPORTED', 'UI code request requires schemaVersion 1.');
  }
  let snapshot: UiCodeReferenceSnapshot;
  try {
    snapshot = toSnapshot(model);
  } catch (error) {
    if (error instanceof RangeError) return fail(request, 'INVALID_CONTRACT', error.message);
    throw error;
  }
  const failure = validateRequest(request, snapshot);
  if (failure) return failure;
  const section = request.section;
  if (request.action === 'search') {
    const query = request.query?.trim().toLocaleLowerCase() ?? '';
    return {
      schemaVersion: 1,
      action: request.action,
      ok: true,
      data: searchComponents(snapshot, query, section),
      diagnostics: [],
    };
  }
  if (!request.component) {
    return fail(request, 'COMPONENT_REQUIRED', 'Provide component for context or code.');
  }
  const component = findRequestedComponent(snapshot, request.component, section);
  if (
    !component ||
    (snapshot.publicApi && !Object.hasOwn(snapshot.publicApi.components, request.component))
  ) {
    return fail(
      request,
      'COMPONENT_NOT_FOUND',
      `Unknown ${section ?? 'public'} component ${request.component}. Use search to find available names.`,
    );
  }
  if (request.action === 'context') {
    const publicParts = snapshot.publicApi?.components[component.name]?.parts;
    return {
      schemaVersion: 1,
      action: request.action,
      ok: true,
      data: {
        ...component,
        owner: uiCodeOwner(component.name),
        examples: compositionExamples[component.name],
        ...(publicParts && { publicParts }),
        optionalParts: optionalUiParts(component.name, publicParts),
        recipeParts: uiCodeRecipeParts(component, snapshot.publicApi),
        relatedParts: publicParts?.filter((part) => part !== 'Root') ?? [],
      },
      diagnostics: [],
    };
  }
  if (request.action !== 'code') {
    return fail(request, 'ACTION_UNSUPPORTED', `Unknown UI code action ${request.action}.`);
  }
  try {
    const { generation, diagnostics } = generateRequestedCode(component, request, snapshot);
    return {
      schemaVersion: 1,
      action: request.action,
      ok: true,
      data: generation,
      diagnostics,
    };
  } catch (error: unknown) {
    return fail(
      request,
      error instanceof UiCodeNeedsInputError
        ? 'NEEDS_INPUT'
        : error instanceof UiCodeSelectionError
          ? 'INVALID_SELECTION'
          : 'CODE_GENERATION_FAILED',
      error instanceof Error ? error.message : String(error),
    );
  }
};

export {
  runUiProject,
  type UiProjectChange,
  type UiProjectDiagnostic,
  type UiProjectRequest,
  type UiProjectResult,
} from './project';
