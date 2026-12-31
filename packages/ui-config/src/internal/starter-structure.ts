import type { TokenContractV1 } from '@sambl/token-contract';
import type { UiConfig } from '../types';
import { mergeComponents } from './merge-components';
import { createCompleteFieldStructure } from './starter/complete-fields';
import { createCompleteLayoutStructure } from './starter/complete-layout';
import { createCompleteNavigationStructure } from './starter/complete-navigation';
import { createContentStructure } from './starter/content-structure';
import { createControlStructure } from './starter/control-structure';
import { applyStarterDefaults } from './starter/defaults';
import { createDialogStructure } from './starter/dialog-structure';

const starterComponents = (contract?: TokenContractV1): NonNullable<UiConfig['components']> =>
  mergeComponents(
    createControlStructure(contract),
    createContentStructure(contract),
    createDialogStructure(contract),
    createCompleteFieldStructure(contract),
    createCompleteLayoutStructure(contract),
    createCompleteNavigationStructure(contract),
  );

export const createStarterUiConfig = (contract?: TokenContractV1): UiConfig => {
  const components = starterComponents(contract) ?? {};
  for (const component of Object.values(components)) {
    if (!component.typography) continue;
    // Recipes can share the same base object. Presets must stay local to the current recipe.
    component.base = { ...component.base };
    for (const slot of Object.keys(component.typography)) {
      component.base[slot] = {
        fontFeatureSettings: '"ss01" 1, "ss02" 1, "ss03" 1, "ss05" 1, "ss09" 1',
        ...component.base[slot],
      };
    }
  }
  if (contract) {
    applyStarterDefaults(components, contract);
    for (const section of ['items', 'shared'] as const) {
      for (const [name, component] of Object.entries(contract.components[section] ?? {})) {
        const key = section === 'shared' ? `shared-${name}` : name;
        const current = components[key] ?? {};
        if (
          !Object.hasOwn(component.layers, 'focus-ring') ||
          current.slots?.['focus-ring'] === 'root'
        )
          continue;
        components[key] = {
          ...current,
          base: {
            ...current.base,
            root: { position: 'relative', ...current.base?.root },
            'focus-ring': {
              position: 'absolute',
              inset: '-3px',
              borderStyle: 'solid',
              borderWidth: 0,
              pointerEvents: 'none',
              ...current.base?.['focus-ring'],
            },
          },
          propertyMap: {
            ...current.propertyMap,
            'focus-ring': { padding: 'inset', ...current.propertyMap?.['focus-ring'] },
          },
        };
      }
    }
  }
  return { components };
};

export const mergeUiConfig = (custom: UiConfig, contract: TokenContractV1): UiConfig => {
  const starter = createStarterUiConfig(contract);
  return { ...custom, components: mergeComponents(starter.components, custom.components) };
};
