import type {
  TokenCompileComponentStyleBindingPlan,
  TokenCompileComponentTypographyBindingPlan,
  TokenContractV1,
} from '../contracts';
import { getValueByPath, isRecord } from '../internal/json';
import { collectStyleObjects, toTypographyStyleName } from './styles-shared';

export const collectComponentTypographyBindings = (
  contract: TokenContractV1,
): TokenCompileComponentTypographyBindingPlan[] =>
  Object.entries(contract.components.items).flatMap(([componentName, component]) =>
    collectStyleObjects(component.theme ?? {}, `components.items.${componentName}.theme`).flatMap(
      ({ path, value }) => {
        const typography = value.typography;
        if (
          !isRecord(typography) ||
          typography.type !== 'string' ||
          typeof typography.value !== 'string'
        ) {
          return [];
        }
        const layerName = path.split('.').at(-1);
        const stylePath = `semantic.typography.${typography.value}`;
        const styleValue = getValueByPath(contract, stylePath);
        const styleName = isRecord(styleValue)
          ? toTypographyStyleName(stylePath)
          : typography.value.replaceAll('.', '/');
        const tokenPath = `${path}.typography`;
        return [
          {
            componentName,
            layerName,
            operationId: `component-typography:${path}.typography`,
            styleName,
            stylePath,
            tokenPath,
          },
        ];
      },
    ),
  );

export const collectComponentStyleBindings = (
  contract: TokenContractV1,
): TokenCompileComponentStyleBindingPlan[] =>
  Object.entries(contract.components.items).flatMap(([componentName, component]) =>
    collectStyleObjects(component.theme ?? {}, `components.items.${componentName}.theme`).flatMap(
      ({ path, value }) => {
        const layerName = path.split('.').at(-1);
        return [
          ['color-style', 'paint'] as const,
          ['effect-style', 'effect'] as const,
          ['layout-grid-style', 'layout-grid'] as const,
        ].flatMap(([prop, styleKind]) => {
          const token = value[prop];
          if (!isRecord(token) || typeof token.value !== 'string') return [];
          const stylePath = token.value.replace(/^\{|\}$/g, '');
          const styleName = stylePath
            .replace(/^semantic\.styles\.(paint|effect|layout-grid)\./, '')
            .replaceAll('.', '/');
          const tokenPath = `${path}.${prop}`;
          return [
            {
              componentName,
              layerName,
              operationId: `component-style:${path}.${layerName}.${prop}`,
              styleKind,
              styleName,
              stylePath,
              tokenPath,
            },
          ];
        });
      },
    ),
  );
