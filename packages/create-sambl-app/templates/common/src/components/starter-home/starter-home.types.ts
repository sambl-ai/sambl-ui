import type { PackageManager } from '../../types';

export interface StarterHomeProps {
  framework: 'Next.js' | 'TanStack Start';
  packageManager: PackageManager;
  layout: 'single' | 'monorepo';
}
