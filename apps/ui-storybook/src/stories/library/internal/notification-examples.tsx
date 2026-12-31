import { CloseIcon, PlusIcon } from '@sambl/icons';
import {
  Button,
  createToaster,
  FlexButton,
  NotificationProvider,
  RichIcon,
  Snackbar,
  Toast,
} from '@sambl/ui';
import { type ReactNode, useMemo, useState } from 'react';

export type SnackbarIntent = 'neutral' | 'positive' | 'warning' | 'negative' | 'info';
export type FigmaPlacement =
  'Top Center' | 'Top Start' | 'Top End' | 'Bottom Center' | 'Bottom Start' | 'Bottom End';

const placements = {
  'Top Center': 'top',
  'Top Start': 'top-start',
  'Top End': 'top-end',
  'Bottom Center': 'bottom',
  'Bottom Start': 'bottom-start',
  'Bottom End': 'bottom-end',
} as const;

function ToastCard({ title }: { title: ReactNode }) {
  return (
    <Toast.Root>
      <Toast.Icon>
        <RichIcon.Root size="400" aria-hidden="true">
          <RichIcon.MaskedContent>
            <RichIcon.Graphic>
              <PlusIcon />
            </RichIcon.Graphic>
          </RichIcon.MaskedContent>
        </RichIcon.Root>
      </Toast.Icon>
      <Toast.Label>{title}</Toast.Label>
    </Toast.Root>
  );
}

export type ToastPlacement = NonNullable<Parameters<typeof createToaster>[0]['placement']>;

export function ToastExample({
  placement = 'bottom-end',
}: {
  placement?: FigmaPlacement | ToastPlacement;
}) {
  const resolvedPlacement =
    placement in placements
      ? placements[placement as FigmaPlacement]
      : (placement as ToastPlacement);
  const toaster = useMemo(
    () => createToaster({ placement: resolvedPlacement }),
    [resolvedPlacement],
  );
  return (
    <>
      <Button.Root
        size="500"
        variant="primary"
        intent="brand"
        type="button"
        onClick={() => toaster.create({ title: 'Changes saved' })}
      >
        <Button.Label>Show toast</Button.Label>
      </Button.Root>
      <NotificationProvider toaster={toaster}>
        {(item) => <ToastCard title={item.title} />}
      </NotificationProvider>
    </>
  );
}

export function SnackbarExample({ intent }: { intent: SnackbarIntent }) {
  const [saved, setSaved] = useState(false);
  const toaster = useMemo(() => createToaster({ placement: 'bottom-start' }), []);
  return (
    <>
      <Button.Root
        size="500"
        variant="secondary"
        intent="neutral"
        type="button"
        onClick={() => {
          setSaved(true);
          toaster.create({
            title: `${intent[0]?.toUpperCase() ?? ''}${intent.slice(1)} notification`,
            description: 'Your changes are ready.',
          });
        }}
      >
        <Button.Label>Show {intent} snackbar</Button.Label>
      </Button.Root>
      <output>{saved ? 'Changes saved' : 'Draft'}</output>
      <NotificationProvider toaster={toaster}>
        {(item) => (
          <Snackbar.Root intent={intent}>
            <Snackbar.Content>
              <RichIcon.Root size="600" flexShrink={0} aria-hidden="true">
                <RichIcon.MaskedContent>
                  <RichIcon.Graphic>
                    <PlusIcon />
                  </RichIcon.Graphic>
                </RichIcon.MaskedContent>
              </RichIcon.Root>
              <Snackbar.MessageGroup>
                <Snackbar.TextList>
                  <Snackbar.Message>{item.title}</Snackbar.Message>
                  <Snackbar.Description>{item.description}</Snackbar.Description>
                </Snackbar.TextList>
                <Snackbar.Actions>
                  <Snackbar.ActionTrigger asChild>
                    <FlexButton.Root
                      size="400"
                      intent="neutral"
                      onClick={() => {
                        setSaved(false);
                        toaster.dismiss(item.id);
                      }}
                    >
                      Undo
                    </FlexButton.Root>
                  </Snackbar.ActionTrigger>
                </Snackbar.Actions>
              </Snackbar.MessageGroup>
            </Snackbar.Content>
            <Snackbar.CloseTrigger asChild>
              <Button.Root
                size="200"
                variant="secondary"
                intent="neutral"
                aria-label="Close snackbar"
              >
                <Button.Icon>
                  <CloseIcon size={14} aria-hidden="true" />
                </Button.Icon>
              </Button.Root>
            </Snackbar.CloseTrigger>
          </Snackbar.Root>
        )}
      </NotificationProvider>
    </>
  );
}
