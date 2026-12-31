import { Progress, Slider } from '@sambl/ui';
import type { RuntimeVariant } from './variant-grid';
import { interactionProps, variantValue } from './variant-grid';

type Tone = 'brand' | 'brand-extra' | 'neutral' | 'absinthe' | 'prosecco' | 'negroni' | 'curacao';

const tone = (variant: RuntimeVariant): Tone => variantValue(variant.Tone || 'Brand') as Tone;

export function ProgressExample({ variant }: { variant: RuntimeVariant }) {
  return (
    <Progress.Root value={62.5} tone={tone(variant)} aria-label="Progress" width={320}>
      <Progress.Track>
        <Progress.Range />
      </Progress.Track>
    </Progress.Root>
  );
}

export function SliderExample({ variant }: { variant: RuntimeVariant }) {
  return (
    <Slider.Root
      defaultValue={[58]}
      tone={tone(variant)}
      aria-label={['Slider']}
      width={288}
      {...interactionProps(variant)}
    >
      <Slider.Control>
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb index={0} {...interactionProps(variant)}>
          <Slider.HiddenInput />
        </Slider.Thumb>
      </Slider.Control>
    </Slider.Root>
  );
}
