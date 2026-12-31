import {
  ChevronDownIcon,
  ChevronRightIcon,
  CloseIcon,
  MenuIcon,
  NavChevronLeftIcon,
  PlusIcon,
} from '@sambl/icons';
import { Accordion, Breadcrumbs, Button, NavBar, RichIcon, TabBar } from '@sambl/ui';
import type { ReactNode } from 'react';
import { interactionProps, type RuntimeVariant } from './variant-grid';

const navButton = (icon: ReactNode, label: string) => (
  <Button.Root size="300" variant="secondary" intent="neutral" aria-label={label}>
    <Button.Icon>{icon}</Button.Icon>
  </Button.Root>
);

export function navStartPreview(variant: RuntimeVariant) {
  let content: ReactNode;
  switch (variant.Variant) {
    case 'Menu':
      content = navButton(<MenuIcon size={16} />, 'Menu');
      break;
    case 'Custom':
      content = navButton(<PlusIcon size={16} />, 'Custom action');
      break;
    case 'Empty':
      content = null;
      break;
    default:
      content = navButton(<NavChevronLeftIcon size={16} />, 'Back');
  }
  return (
    <NavBar.Root>
      <NavBar.Start>{content}</NavBar.Start>
    </NavBar.Root>
  );
}

export function navCenterPreview(variant: RuntimeVariant) {
  let content: ReactNode;
  switch (variant.Variant?.toLowerCase()) {
    case 'prominent':
      content = 'Title';
      break;
    case 'custom':
      content = <span>Custom center content</span>;
      break;
    case 'empty':
      content = null;
      break;
    default:
      content = 'Title';
  }
  return (
    <NavBar.Root>
      <NavBar.Center
        variant={
          variant.Variant?.toLowerCase() === 'prominent'
            ? 'prominent'
            : variant.Variant?.toLowerCase() === 'custom'
              ? 'custom'
              : variant.Variant?.toLowerCase() === 'empty'
                ? 'empty'
                : 'default'
        }
      >
        {content}
      </NavBar.Center>
    </NavBar.Root>
  );
}

export function navEndPreview(variant: RuntimeVariant) {
  const count = variant.Variant === '3 Actions' ? 3 : variant.Variant === '2 Actions' ? 2 : 1;
  let content: ReactNode;
  if (variant.Variant === 'Empty') content = null;
  else if (variant.Variant === 'Custom')
    content = navButton(<PlusIcon size={16} />, 'Custom action');
  else if (variant.Variant === 'Close') content = navButton(<CloseIcon size={16} />, 'Close');
  else
    content = ['first', 'second', 'third'].slice(0, count).map((action, index) => (
      <Button.Root
        key={action}
        size="300"
        variant="secondary"
        intent="neutral"
        aria-label={`Action ${index + 1}`}
      >
        <Button.Icon>
          <PlusIcon size={16} />
        </Button.Icon>
      </Button.Root>
    ));
  return (
    <NavBar.Root>
      <NavBar.End>{content}</NavBar.End>
    </NavBar.Root>
  );
}

export function navBarPreview() {
  return (
    <NavBar.Root aria-label="Page navigation">
      <NavBar.Start>{navButton(<NavChevronLeftIcon size={16} />, 'Back')}</NavBar.Start>
      <NavBar.Center>Title</NavBar.Center>
      <NavBar.End>{navButton(<PlusIcon size={16} />, 'Action')}</NavBar.End>
    </NavBar.Root>
  );
}

export function accordionPreview() {
  return (
    <Accordion.Root collapsible>
      <Accordion.Item value="item">
        <Accordion.ItemTrigger>
          <span>Where do component styles come from?</span>
          <Accordion.ItemIndicator>
            <Accordion.IndicatorButton>
              <Accordion.IndicatorIcon>
                <ChevronDownIcon size={14} aria-hidden="true" />
              </Accordion.IndicatorIcon>
            </Accordion.IndicatorButton>
          </Accordion.ItemIndicator>
        </Accordion.ItemTrigger>
        <Accordion.ItemContent>
          They come from the token contract and the active Sambl provider.
        </Accordion.ItemContent>
      </Accordion.Item>
    </Accordion.Root>
  );
}

function tabBarGroupPreview() {
  return (
    <TabBar.Group>
      <TabBar.Items>
        {['home', 'search', 'updates', 'profile'].map((destination, index) => (
          <TabBar.Item href={`#${destination}`} key={destination} selected={index === 0}>
            <TabBar.ItemIcon>
              <PlusIcon size={24} aria-hidden="true" />
            </TabBar.ItemIcon>
            <TabBar.ItemContent>{destination}</TabBar.ItemContent>
          </TabBar.Item>
        ))}
      </TabBar.Items>
    </TabBar.Group>
  );
}

export function tabBarPreview() {
  return (
    <TabBar.Root aria-label="App destinations">
      <TabBar.Groups>{tabBarGroupPreview()}</TabBar.Groups>
    </TabBar.Root>
  );
}

function breadcrumbPreview(variant: RuntimeVariant) {
  const last = variant['Is Last'] === 'True';
  const current = variant['Is Current'] === 'True';
  const disabled = variant.State === 'Disabled';
  return (
    <Breadcrumbs.Item {...interactionProps(variant)}>
      {current ? (
        <Breadcrumbs.Current aria-current="page">Breadcrumb</Breadcrumbs.Current>
      ) : (
        <Breadcrumbs.Link href={disabled ? undefined : '#page'} aria-disabled={disabled}>
          Breadcrumb
        </Breadcrumbs.Link>
      )}
      {last ? null : (
        <Breadcrumbs.ItemSeparator aria-hidden="true">
          <RichIcon.Root size="100">
            <RichIcon.MaskedContent>
              <RichIcon.Graphic>
                <ChevronRightIcon size={12} />
              </RichIcon.Graphic>
            </RichIcon.MaskedContent>
          </RichIcon.Root>
        </Breadcrumbs.ItemSeparator>
      )}
    </Breadcrumbs.Item>
  );
}

export function breadcrumbsPreview() {
  return (
    <Breadcrumbs.Root aria-label="Breadcrumbs">
      <Breadcrumbs.List>
        {breadcrumbPreview({ 'Is Last': 'False' })}
        {breadcrumbPreview({ 'Is Last': 'False' })}
        {breadcrumbPreview({ 'Is Last': 'True', 'Is Current': 'True' })}
      </Breadcrumbs.List>
    </Breadcrumbs.Root>
  );
}
