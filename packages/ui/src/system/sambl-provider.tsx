import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { samblResetCss } from '../generated/reset';
import { useConfigurationOwner } from './config-ownership';
import {
  RuntimeStyle,
  type ServerStylePlacement,
  ServerStylePlacementContext,
} from './runtime-style';
import { createSamblSystem, type SamblConfig } from './sambl-config';
import type { SamblSystem } from './system.types';

const unstyledSystem: SamblSystem = { recipes: {} };
type ProviderContext = {
  system: SamblSystem;
  config?: SamblConfig;
  hasReset: boolean;
};
const SystemContext = createContext<ProviderContext>({
  system: unstyledSystem,
  hasReset: false,
});

export interface SamblProviderProps {
  children: ReactNode;
  /** Import only the desired platform, e.g. config from @sambl/ui-config/web. */
  config?: SamblConfig;
  /** Optional custom recipes and style resolvers, merged over the active configuration. */
  system?: SamblSystem;
  /** Install the shared browser reset once in this provider tree. Defaults to true. */
  resetCss?: boolean;
  /** CSP nonce applied to configuration, reset, and component style elements. */
  nonce?: string;
  /** Set to external when server styles are supplied outside the hydration root. */
  serverStylePlacement?: ServerStylePlacement;
}

export function SamblProvider({
  children,
  config,
  system,
  resetCss = true,
  nonce,
  serverStylePlacement,
}: SamblProviderProps) {
  const parent = useContext(SystemContext);
  const inheritedStylePlacement = useContext(ServerStylePlacementContext);
  const activeConfig = config ?? parent.config;
  const ownedConfig = activeConfig !== parent.config ? activeConfig : undefined;
  useConfigurationOwner(ownedConfig);
  const base = config && config !== parent.config ? createSamblSystem(config) : parent.system;
  const resolvedSystem = useMemo(
    () => ({
      ...base,
      ...system,
      recipes: system ? { ...base.recipes, ...system.recipes } : base.recipes,
      styleNonce: nonce ?? system?.styleNonce ?? base.styleNonce,
    }),
    [base, system, nonce],
  );
  const value = useMemo(
    () => ({
      system: resolvedSystem,
      config: activeConfig,
      hasReset: parent.hasReset || resetCss,
    }),
    [resolvedSystem, activeConfig, parent.hasReset, resetCss],
  );
  if (parent.config && config && config !== parent.config) {
    throw new Error(
      'SamblProvider supports one active configuration per provider tree. Switch config on the outer provider.',
    );
  }
  return (
    <SystemContext.Provider value={value}>
      <ServerStylePlacementContext value={serverStylePlacement ?? inheritedStylePlacement}>
        {resetCss && !parent.hasReset && (
          <RuntimeStyle
            id="sambl-reset"
            css={samblResetCss}
            precedence="sambl-reset"
            data-sambl-reset=""
            nonce={resolvedSystem.styleNonce}
          />
        )}
        {ownedConfig?.css && (
          <RuntimeStyle
            id={`sambl-config-${ownedConfig.platform?.mode ?? 'custom'}`}
            css={ownedConfig.css}
            precedence="sambl-config"
            data-sambl-config={ownedConfig.platform?.mode ?? ''}
            nonce={resolvedSystem.styleNonce}
          />
        )}
        {children}
      </ServerStylePlacementContext>
    </SystemContext.Provider>
  );
}

export function useSamblSystem(): SamblSystem {
  return useContext(SystemContext).system;
}
