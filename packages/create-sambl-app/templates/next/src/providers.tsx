'use client';

import { SamblProvider } from '@sambl/ui';
import type { ReactNode } from 'react';
import config from './sambl-config';

export function Providers({ children }: { children: ReactNode }) {
  return <SamblProvider config={config}>{children}</SamblProvider>;
}
