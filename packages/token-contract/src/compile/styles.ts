import type {
  TokenCompileEffectStylePlan,
  TokenCompileLayoutGridStylePlan,
  TokenCompilePaintStylePlan,
  TokenCompileTextStylePlan,
  TokenContractV1,
  TokenFigmaBindingManifest,
} from '../contracts';
import { getValueByPath, isRecord } from '../internal/json';
import { collectReferencePaths, extractReferencePath, getTokenAtPath } from '../internal/tokens';
import { resolveCollectionForToken, resolveReferenceVariableName, toVariableName } from './helpers';
import type { StylePlans } from './styles.types';
import {
  collectComponentStyleBindings,
  collectComponentTypographyBindings,
} from './styles-components';
import { attachExistingStyleBindings } from './styles-existing-bindings';
import { collectStyleObjects, toTypographyStyleName } from './styles-shared';

const resolveRawValue = (contract: TokenContractV1, value: unknown): unknown => {
  const referencePath = extractReferencePath(value);
  if (referencePath) {
    const referenced = getValueByPath(contract, referencePath);
    return isRecord(referenced) && 'value' in referenced
      ? resolveRawValue(contract, referenced.value)
      : value;
  }
  return value;
};

export const collectTextStylePlans = (contract: TokenContractV1): TokenCompileTextStylePlan[] => {
  const typography = isRecord(contract.semantic.typography) ? contract.semantic.typography : {};
  return collectStyleObjects(typography, 'semantic.typography').map(({ path, value }) => {
    const stylePath = path;
    const styleName = toTypographyStyleName(path);
    const properties = Object.fromEntries(
      Object.entries(value).map(([property, token]) => [
        property,
        isRecord(token) && 'value' in token ? resolveRawValue(contract, token.value) : token,
      ]),
    );
    const variableRefsByProperty = Object.fromEntries(
      Object.entries(value).flatMap(([property, token]) => {
        if (!isRecord(token) || !('value' in token)) {
          return [];
        }
        const tokenPath = `${path}.${property}`;
        const typographyToken = getTokenAtPath(contract, tokenPath);
        if (!typographyToken) {
          return [];
        }
        const collection = resolveCollectionForToken(contract, tokenPath, typographyToken);
        return [[property, toVariableName(tokenPath, collection)]];
      }),
    );
    const dependencyPaths = collectReferencePaths(value);
    return {
      dependencyPaths,
      operationId: `text-style:${stylePath}`,
      properties,
      styleName,
      stylePath,
      tokenPath: stylePath,
      variableRefsByProperty,
    };
  });
};

const collectFigmaPaintStyles = (contract: TokenContractV1): TokenCompilePaintStylePlan[] => {
  const paintStyles = getValueByPath(contract, 'semantic.styles.paint');
  return collectStyleObjects(paintStyles, 'semantic.styles.paint').map(({ path, value }) => {
    const dependencyPaths = collectReferencePaths(value);
    const paints = Array.isArray(value.paints) ? value.paints : [];
    const styleName = path.replace(/^semantic\.styles\.paint\./, '').replaceAll('.', '/');
    const variableRefsByProperty = Object.fromEntries(
      dependencyPaths.map((referencePath, index) => [
        `${index}.color`,
        resolveReferenceVariableName(referencePath),
      ]),
    );
    return {
      dependencyPaths,
      operationId: `paint-style:${path}`,
      paints,
      styleName,
      stylePath: path,
      tokenPath: path,
      variableRefsByProperty,
    };
  });
};

const collectFigmaEffectStyles = (contract: TokenContractV1): TokenCompileEffectStylePlan[] => {
  const effectStyles = getValueByPath(contract, 'semantic.styles.effect');
  return collectStyleObjects(effectStyles, 'semantic.styles.effect').map(({ path, value }) => {
    const dependencyPaths = collectReferencePaths(value);
    const effects = Array.isArray(value.effects) ? value.effects : [];
    const styleName = path.replace(/^semantic\.styles\.effect\./, '').replaceAll('.', '/');
    const variableRefsByProperty = collectEffectVariableRefs(value);
    return {
      dependencyPaths,
      effects,
      operationId: `effect-style:${path}`,
      styleName,
      stylePath: path,
      tokenPath: path,
      variableRefsByProperty,
    };
  });
};

const collectFigmaLayoutGridStyles = (
  contract: TokenContractV1,
): TokenCompileLayoutGridStylePlan[] => {
  const layoutGridStyles = getValueByPath(contract, 'semantic.styles.layout-grid');
  return collectStyleObjects(layoutGridStyles, 'semantic.styles.layout-grid').map(
    ({ path, value }) => {
      const dependencyPaths = collectReferencePaths(value);
      const layoutGrids = Array.isArray(value.layoutGrids) ? value.layoutGrids : [];
      const styleName = path.replace(/^semantic\.styles\.layout-grid\./, '').replaceAll('.', '/');
      const variableRefsByProperty = collectLayoutGridVariableRefs(value);
      return {
        dependencyPaths,
        layoutGrids,
        operationId: `layout-grid-style:${path}`,
        styleName,
        stylePath: path,
        tokenPath: path,
        variableRefsByProperty,
      };
    },
  );
};

const layoutGridBindableFields: Record<string, string> = {
  count: 'count',
  gutter: 'gutterSize',
  offset: 'offset',
  'section-size': 'sectionSize',
};

const collectLayoutGridVariableRefs = (value: Record<string, unknown>): Record<string, string> => {
  const layoutGrids = Array.isArray(value.layoutGrids) ? value.layoutGrids : [];
  return Object.fromEntries(
    layoutGrids.flatMap((layoutGrid, index) => {
      if (!isRecord(layoutGrid)) {
        return [];
      }
      return Object.entries(layoutGrid).flatMap(([property, propertyValue]) => {
        const field = layoutGridBindableFields[property];
        if (!field) {
          return [];
        }
        const referencePath = extractReferencePath(propertyValue);
        return referencePath
          ? [[`${index}.${field}`, resolveReferenceVariableName(referencePath)]]
          : [];
      });
    }),
  );
};

const effectBindableFields: Record<string, string> = {
  color: 'color',
  radius: 'radius',
  'blur-radius': 'radius',
  'spread-radius': 'spread',
  'offset-x': 'offsetX',
  'offset-y': 'offsetY',
};

const collectEffectVariableRefs = (value: Record<string, unknown>): Record<string, string> => {
  const effects = Array.isArray(value.effects) ? value.effects : [];
  return Object.fromEntries(
    effects.flatMap((effect, index) => {
      if (!isRecord(effect)) {
        return [];
      }
      return Object.entries(effect).flatMap(([property, propertyValue]) => {
        const field = effectBindableFields[property];
        if (!field) {
          return [];
        }
        const referencePath = extractReferencePath(propertyValue);
        return referencePath
          ? [[`${index}.${field}`, resolveReferenceVariableName(referencePath)]]
          : [];
      });
    }),
  );
};

export const collectStylePlans = (
  contract: TokenContractV1,
  existingManifest?: TokenFigmaBindingManifest,
): StylePlans =>
  attachExistingStyleBindings(
    {
      componentStyleBindingsPlan: collectComponentStyleBindings(contract),
      componentTypographyBindingsPlan: collectComponentTypographyBindings(contract),
      effectStylesPlan: collectFigmaEffectStyles(contract),
      layoutGridStylesPlan: collectFigmaLayoutGridStyles(contract),
      paintStylesPlan: collectFigmaPaintStyles(contract),
      textStylesPlan: collectTextStylePlans(contract),
    },
    existingManifest,
  );
