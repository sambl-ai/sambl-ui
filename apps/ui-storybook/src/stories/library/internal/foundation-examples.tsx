import { PlusIcon } from '@sambl/icons';
import {
  Badge,
  type BadgeRootProps,
  Box,
  Flex,
  Loader,
  type LoaderRootProps,
  Pimple,
  type PimpleRootProps,
  RichIcon,
  type RichIconRootProps,
  SemanticText,
  type SemanticTextProps,
  Separator,
  type SeparatorProps,
} from '@sambl/ui';
import sampleImage from '../image-example.png';
import { type RuntimeVariant, variantValue } from './variant-grid';

type SampleProps = { variant: RuntimeVariant; decorated?: boolean };

export function PimpleExample({ variant }: SampleProps) {
  const props = { size: variant.Size, tone: variantValue(variant.Tone) } as PimpleRootProps;
  return (
    <Pimple.Root {...props}>{variant.Size !== '200' && <Pimple.Label>2</Pimple.Label>}</Pimple.Root>
  );
}

export function LoaderExample({ variant }: SampleProps) {
  const props = {
    variant: variantValue(variant.Variant),
    tone: variantValue(variant.Tone),
  } as LoaderRootProps;
  const tone = variantValue(variant.Tone);
  const background =
    variantValue(variant.Variant) === 'on-tone'
      ? `palette.${tone}.600`
      : variantValue(variant.Tone) === 'dark'
        ? 'palette.neutral.900'
        : undefined;
  return (
    <Box data-loader-sample-background="" background={background} display="inline-flex" padding={8}>
      <Loader.Root {...props} role="status" aria-label="Loading">
        <Loader.Track />
        <Loader.Indicator />
      </Loader.Root>
    </Box>
  );
}

export function BadgeExample({ variant, decorated }: SampleProps) {
  const props = {
    size: variant.Size,
    variant: variantValue(variant.Variant),
    intent: variantValue(variant.Intent),
  } as BadgeRootProps;
  return (
    <Badge.Root {...props}>
      <Badge.Content>
        {decorated && (
          <Badge.Icon>
            <PlusIcon aria-hidden="true" />
          </Badge.Icon>
        )}
        <Badge.Label>Label</Badge.Label>
        {decorated && (
          <Badge.Icon>
            <PlusIcon aria-hidden="true" />
          </Badge.Icon>
        )}
      </Badge.Content>
    </Badge.Root>
  );
}

export function RichIconExample({ variant, decorated }: SampleProps) {
  const props = { size: variant.Size, shape: variantValue(variant.Shape) } as RichIconRootProps;
  return (
    <RichIcon.Root {...props}>
      <RichIcon.MaskedContent>
        <RichIcon.Graphic>
          <PlusIcon aria-hidden="true" />
        </RichIcon.Graphic>
      </RichIcon.MaskedContent>
      {decorated && <RichIcon.Stroke stroke="colors.border.neutral-secondary" strokeWidth={2} />}
    </RichIcon.Root>
  );
}

export function RichIconOptionalExamples({ variant }: SampleProps) {
  const props = { size: variant.Size, shape: variantValue(variant.Shape) } as RichIconRootProps;
  return (
    <Flex alignItems="center" gap={24}>
      <RichIcon.Root {...props}>
        <RichIcon.MaskedContent>
          <RichIcon.Graphic>
            <PlusIcon aria-hidden="true" />
          </RichIcon.Graphic>
        </RichIcon.MaskedContent>
        <RichIcon.Stroke stroke="colors.border.neutral-secondary" strokeWidth={2} />
      </RichIcon.Root>
      <RichIcon.Root backgroundColor="#ee5260" {...props}>
        <RichIcon.MaskedContent>
          <RichIcon.Image src={sampleImage} alt="" />
          <RichIcon.Graphic>
            <PlusIcon aria-hidden="true" color="white" />
          </RichIcon.Graphic>
        </RichIcon.MaskedContent>
        <RichIcon.Stroke stroke="colors.border.neutral-secondary" strokeWidth={2} />
      </RichIcon.Root>
      <RichIcon.Root {...props}>
        <RichIcon.MaskedContent>
          <RichIcon.Image src={sampleImage} alt="" />
        </RichIcon.MaskedContent>
        <RichIcon.Stroke stroke="colors.border.neutral-secondary" strokeWidth={2} />
      </RichIcon.Root>
      <RichIcon.Root {...props}>
        <RichIcon.MaskedContent>
          <RichIcon.Slot>
            <PlusIcon aria-hidden="true" />
          </RichIcon.Slot>
        </RichIcon.MaskedContent>
        <RichIcon.Stroke stroke="colors.border.neutral-secondary" strokeWidth={2} />
      </RichIcon.Root>
    </Flex>
  );
}

export function SemanticTextExample({ variant }: SampleProps) {
  const props = {
    variant: variantValue(variant.Variant ?? variant.Style),
  } as SemanticTextProps;
  return <SemanticText {...props}>Text</SemanticText>;
}

export function SeparatorExample({ variant }: SampleProps) {
  const props = {
    size: variant.Size,
    direction: variantValue(variant.Direction),
  } as SeparatorProps;
  return (
    <Flex width={200} height={60} alignItems="center">
      <Separator {...props} />
    </Flex>
  );
}
