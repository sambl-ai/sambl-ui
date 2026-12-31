import type {
  TokenCompileVariableReference,
  TokenFigmaBindingManifest,
  TokenFigmaBindingVariable,
  TokenFigmaBindingVariableDetails,
} from '../contracts';
import type { TokenCompileApplyDelta } from './apply-delta';

type MutableReference = Omit<TokenCompileVariableReference, 'requiredByOperationIds'> & {
  requiredByOperationIds: Set<string>;
};

const stylePlans = (delta: TokenCompileApplyDelta) => [
  ...delta.effectStylesPlan,
  ...delta.layoutGridStylesPlan,
  ...delta.paintStylesPlan,
  ...delta.textStylesPlan,
];

const isUsableBinding = (
  binding: TokenFigmaBindingVariable | undefined,
): binding is TokenFigmaBindingVariableDetails =>
  Boolean(binding?.status === 'active' && binding.figmaCollectionId && binding.figmaVariableId);

/**
 * Projects only persisted variables required to resolve aliases or style bindings
 * in this delta. This keeps a one-token bridge payload small while avoiding a
 * complete Figma variable inventory scan.
 */
export const collectApplyVariableReferences = (
  delta: TokenCompileApplyDelta,
  manifest?: TokenFigmaBindingManifest,
): TokenCompileVariableReference[] => {
  if (!manifest) return [];

  const collectionNamesById = new Map(
    Object.values(manifest.collections).map((binding) => [
      binding.figmaCollectionId,
      binding.collectionName,
    ]),
  );
  const bindingsByVariableName = new Map<string, TokenFigmaBindingVariableDetails[]>();
  for (const binding of Object.values(manifest.variables)) {
    if (!isUsableBinding(binding)) continue;
    bindingsByVariableName.set(binding.variableName, [
      ...(bindingsByVariableName.get(binding.variableName) ?? []),
      binding,
    ]);
  }

  const referencesById = new Map<string, MutableReference>();
  const addBinding = (binding: TokenFigmaBindingVariableDetails, operationId: string): void => {
    const existing = referencesById.get(binding.figmaVariableId);
    if (existing) {
      existing.requiredByOperationIds.add(operationId);
      return;
    }
    referencesById.set(binding.figmaVariableId, {
      collectionName: collectionNamesById.get(binding.figmaCollectionId) ?? binding.modeDomain,
      figmaCollectionId: binding.figmaCollectionId,
      figmaVariableId: binding.figmaVariableId,
      requiredByOperationIds: new Set([operationId]),
      tokenPath: binding.tokenPath,
      variableName: binding.variableName,
    });
  };
  const addPath = (tokenPath: string, operationId: string): void => {
    const binding = manifest.variables[tokenPath];
    if (isUsableBinding(binding)) addBinding(binding, operationId);
  };

  for (const plan of delta.variablesPlan) {
    for (const tokenPath of plan.dependencyPaths) addPath(tokenPath, plan.operationId);
  }
  for (const plan of stylePlans(delta)) {
    for (const tokenPath of plan.dependencyPaths) addPath(tokenPath, plan.operationId);
    for (const variableName of Object.values(plan.variableRefsByProperty ?? {})) {
      for (const binding of bindingsByVariableName.get(variableName) ?? []) {
        addBinding(binding, plan.operationId);
      }
    }
  }

  return [...referencesById.values()].map((reference) => ({
    ...reference,
    requiredByOperationIds: [...reference.requiredByOperationIds],
  }));
};
