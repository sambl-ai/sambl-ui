import { getTokenAtPath, type TokenContractV1 } from '@sambl/token-contract';
import type { UiSlotStyles, UiStyle } from '../../types';
import { contractTokenVariable } from '../token-css';

export {
  badgeTypography,
  listItemTypography,
  pimpleTypography,
  semanticTextTypography,
} from '@sambl/token-contract';

const maybePreset = (contract: TokenContractV1 | undefined, path: string): string | undefined =>
  contract && getTokenAtPath(contract, `${path}.font-size`) ? path : undefined;

export const markdownTagStyles = (
  contract: TokenContractV1 | undefined,
): Record<string, UiSlotStyles> => {
  const styles: Record<string, string | undefined> = {
    h1: 'header-xl',
    h2: 'header-l',
    h3: 'header-m',
    h4: 'header-s',
    h5: 'header-xs',
    paragraph: 'paragraph-m',
    image: undefined,
  };
  const mapping: Record<string, UiSlotStyles> = {};
  for (const [tag, style] of Object.entries(styles)) {
    const emphasis = tag === 'paragraph' ? 'default' : 'accent';
    const path =
      style && maybePreset(contract, `semantic.typography.semantic.${style}.${emphasis}`);
    if (!contract) continue;
    const root: UiStyle = {};
    if (path) {
      for (const [tokenName, cssName] of [
        ['font-family', 'fontFamily'],
        ['font-size', 'fontSize'],
        ['font-weight', 'fontWeight'],
        ['line-height', 'lineHeight'],
        ['letter-spacing', 'letterSpacing'],
      ]) {
        const value = contractTokenVariable(contract, `${path}.${tokenName}`);
        if (value) root[cssName] = value;
      }
    }
    for (const [tokenName, cssName] of [
      ['padding-block-start', 'paddingBlockStart'],
      ['padding-block-end', 'paddingBlockEnd'],
    ]) {
      const value = contractTokenVariable(
        contract,
        `components.items.markdown.size.${tag}.root.${tokenName}`,
      );
      if (value) root[cssName] = value;
    }
    if (Object.keys(root).length > 0) mapping[tag] = { root };
  }
  return mapping;
};
