import type { TokenContractV1 } from './contracts';
import { getTokenAtPath } from './internal/tokens';

const semanticStyles = [
  'header-xl',
  'header-l',
  'header-m',
  'header-s',
  'header-xs',
  'ui-header-xl',
  'ui-header-l',
  'ui-header-m',
  'ui-header-s',
  'ui-header-xs',
  'paragraph-l',
  'paragraph-m',
  'paragraph-s',
  'compact-l',
  'compact-m',
  'compact-s',
] as const;

const maybePreset = (contract: TokenContractV1 | undefined, path: string): string | undefined =>
  contract && getTokenAtPath(contract, `${path}.font-size`) ? path : undefined;

export const semanticTextTypography = (
  contract: TokenContractV1 | undefined,
): Record<string, string> => {
  const mapping: Record<string, string> = {};
  for (const style of semanticStyles) {
    const emphasis =
      style.startsWith('paragraph-') || style.startsWith('compact-') ? 'default' : 'accent';
    const path = maybePreset(contract, `semantic.typography.semantic.${style}.${emphasis}`);
    if (path) mapping[style] = path;
  }
  return mapping;
};

export const pimpleTypography = (contract: TokenContractV1 | undefined): Record<string, string> => {
  const scales: Record<string, string> = {
    '300': '100',
    '400': '150',
    '500': '200',
    '600': '250',
    '700': '300',
  };
  const mapping: Record<string, string> = {};
  for (const [size, scale] of Object.entries(scales)) {
    const path = maybePreset(contract, `semantic.typography.compact.${scale}.accent`);
    if (path) mapping[size] = path;
  }
  return mapping;
};

export const badgeTypography = (contract: TokenContractV1 | undefined): Record<string, string> => {
  const scales: Record<string, string> = { '400': '150', '500': '200', '600': '200' };
  const mapping: Record<string, string> = {};
  for (const [size, scale] of Object.entries(scales)) {
    const path = maybePreset(contract, `semantic.typography.compact.${scale}.default`);
    if (path) mapping[size] = path;
  }
  return mapping;
};

export const listItemTypography = (
  contract: TokenContractV1 | undefined,
): { title: Record<string, string>; value: Record<string, string> } => {
  const scales: Record<string, string> = { '400': '250', '500': '300', '600': '350' };
  const title: Record<string, string> = {};
  const value: Record<string, string> = {};
  for (const [size, scale] of Object.entries(scales)) {
    const titlePath = maybePreset(contract, `semantic.typography.compact.${scale}.accent`);
    const valuePath = maybePreset(contract, `semantic.typography.compact.${scale}.default`);
    if (titlePath) title[size] = titlePath;
    if (valuePath) value[size] = valuePath;
  }
  return { title, value };
};
