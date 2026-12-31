import { PlusIcon } from '@sambl/icons';
import {
  Button,
  type ButtonRootProps,
  FlexButton,
  type FlexButtonRootProps,
  Link,
  Pimple,
  RichIcon,
  Tappable,
} from '@sambl/ui';
import { interactionProps, type RuntimeVariant, variantValue } from './variant-grid';

type SampleProps = { variant: RuntimeVariant; decorated?: boolean };

export function ButtonExample({ variant, decorated }: SampleProps) {
  const props = {
    size: variant.Size,
    variant: variantValue(variant.Variant),
    intent: variantValue(variant.Intent),
  } as Pick<ButtonRootProps, 'size' | 'variant' | 'intent'>;
  return (
    <Button.Root
      {...props}
      {...interactionProps(variant)}
      disabled={variant.State === 'Disabled'}
      loading={variant.State === 'Loading'}
    >
      {decorated && (
        <Button.Icon>
          <PlusIcon aria-hidden="true" />
        </Button.Icon>
      )}
      <Button.Label>Label</Button.Label>
      {decorated && (
        <Button.Icon>
          <PlusIcon aria-hidden="true" />
        </Button.Icon>
      )}
      {decorated && (
        <Pimple.Root size="400">
          <Pimple.Label>2</Pimple.Label>
        </Pimple.Root>
      )}
    </Button.Root>
  );
}

export function FlexButtonExample({ variant, decorated }: SampleProps) {
  const props = { size: variant.Size, intent: variantValue(variant.Intent) } as Pick<
    FlexButtonRootProps,
    'size' | 'intent'
  >;
  return (
    <FlexButton.Root
      {...props}
      {...interactionProps(variant)}
      disabled={variant.State === 'Disabled'}
      loading={variant.State === 'Loading'}
    >
      {decorated && (
        <FlexButton.Icon>
          <PlusIcon aria-hidden="true" />
        </FlexButton.Icon>
      )}
      <FlexButton.Content>Label</FlexButton.Content>
      {decorated && (
        <FlexButton.Icon>
          <PlusIcon aria-hidden="true" />
        </FlexButton.Icon>
      )}
    </FlexButton.Root>
  );
}

export function LinkExample({ variant }: SampleProps) {
  return (
    <Link href="#link-example" {...interactionProps(variant)}>
      View documentation
    </Link>
  );
}

export function TappableExample({ variant }: SampleProps) {
  return (
    <Tappable {...interactionProps(variant)} aria-label="Add item">
      <RichIcon.Root size="600">
        <RichIcon.MaskedContent>
          <RichIcon.Graphic>
            <PlusIcon aria-hidden="true" />
          </RichIcon.Graphic>
        </RichIcon.MaskedContent>
      </RichIcon.Root>
    </Tappable>
  );
}
