import type {
  ResponsiveValue,
  SamblComponent,
  SamblElementProps,
  TypographyPreset,
} from '../../system';
import { createSamblElement } from '../../system';

const Span = createSamblElement('span');

export type TypographyProps = Omit<SamblElementProps<'span'>, 'preset'> & {
  /** Dot-separated path under semantic.typography, generated from the active token contract. */
  preset: ResponsiveValue<TypographyPreset>;
};

function PresetTypography({ preset, className, ...props }: TypographyProps) {
  return <Span {...props} preset={preset} className={className} data-sambl-root="typography" />;
}

export const Typography = PresetTypography as SamblComponent<
  'span',
  { preset: ResponsiveValue<TypographyPreset> }
>;
