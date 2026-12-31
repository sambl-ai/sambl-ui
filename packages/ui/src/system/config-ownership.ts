import { useInsertionEffect, useLayoutEffect } from 'react';
import type { SamblConfig } from './sambl-config';

const owners = new WeakMap<Document, Map<SamblConfig, number>>();

/** Config CSS is global: separate React roots must not install competing platform recipes. */
export function useConfigurationOwner(config: SamblConfig | undefined) {
  useInsertionEffect(() => {
    if (!config || typeof document === 'undefined') return;
    const configurations = owners.get(document) ?? new Map<SamblConfig, number>();
    configurations.set(config, (configurations.get(config) ?? 0) + 1);
    owners.set(document, configurations);
    return () => {
      const remaining = (configurations.get(config) ?? 1) - 1;
      if (remaining > 0) configurations.set(config, remaining);
      else configurations.delete(config);
      if (!configurations.size) owners.delete(document);
    };
  }, [config]);
  // Validate after all insertion effects, so siblings may replace a shared config in one commit.
  useLayoutEffect(() => {
    if (config && (owners.get(document)?.size ?? 0) > 1) {
      throw new Error(
        'Only one Sambl configuration can be active in a document. Share one config across providers or replace the existing provider config.',
      );
    }
  }, [config]);
}
