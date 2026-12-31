import type { Decorator } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import './variant-grid.css';
import { runtimeVariants, storyControls } from './story-controls';

export type RuntimeVariant = Record<string, string>;

export function contractVariants(layerName: string): RuntimeVariant[] {
  return runtimeVariants(layerName);
}

export const variantLabel = (
  variant: RuntimeVariant,
  _ignoredAxes: readonly string[] = [],
): string =>
  Object.entries(variant)
    .map(([axis, value]) => `${axis}: ${value}`)
    .join(' · ') || 'Default';

export const variantValue = (value: string | undefined): string =>
  value?.toLowerCase().replaceAll(' ', '-') ?? '';

export const interactionProps = (_variant: RuntimeVariant) => ({});

export function VariantGrid({ children }: { children: ReactNode }) {
  return (
    <div className="library-variant-grid" data-variant-grid="">
      {children}
    </div>
  );
}

export function VariantCase({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="library-variant-case" data-variant={label} aria-label={label}>
      <div className="library-variant-preview">{children}</div>
      <p className="library-variant-caption">{label}</p>
    </section>
  );
}

export function libraryMeta(name: string, _ignoredAxes: readonly string[] = []) {
  const axes: Record<string, string[]> = {};
  const controls = storyControls(name, axes, contractVariants(name)[0] ?? {});
  const adapt: Decorator<RuntimeVariant> = (Story, context) => (
    <Story args={controls.adapt(context.args)} />
  );
  return {
    title: `Library/${name}`,
    args: controls.args,
    argTypes: controls.argTypes,
    decorators: [adapt],
    parameters: { layout: 'padded' },
  };
}

export function VariantMatrix({
  name,
  children,
  ignoredAxes = [],
}: {
  name: string;
  children: (variant: RuntimeVariant) => ReactNode;
  ignoredAxes?: readonly string[];
}) {
  return (
    <VariantGrid>
      {contractVariants(name).map((variant) => (
        <VariantCase key={variantLabel(variant)} label={variantLabel(variant, ignoredAxes)}>
          {children(variant)}
        </VariantCase>
      ))}
    </VariantGrid>
  );
}
