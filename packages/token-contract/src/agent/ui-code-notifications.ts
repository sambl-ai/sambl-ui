const placements = ['top', 'top-start', 'top-end', 'bottom', 'bottom-start', 'bottom-end'];
export const notificationExamples: Record<string, readonly string[]> = {
  toast: placements,
  'notification-provider': placements,
  snackbar: ['connection'],
};
export function notificationTemplate(
  name: string,
  attrs: string,
  example: string | undefined,
  intent: string,
  parts: readonly string[] = [],
) {
  const snackbar = name === 'snackbar';
  const connection = example === 'connection';
  const icon = parts.includes('Icon');
  const action = connection
    ? `                  <FlexButton.Root size="400" intent="neutral" onClick={() => toaster.dismiss(item.id)}>
                    Dismiss
                  </FlexButton.Root>`
    : `                  <Snackbar.ActionTrigger asChild>
                    <FlexButton.Root size="400" intent="neutral" onClick={() => { setSaved(false); toaster.dismiss(item.id); }}>
                      Undo
                    </FlexButton.Root>
                  </Snackbar.ActionTrigger>`;
  const card = snackbar
    ? `          <Snackbar.Root${attrs}>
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
${action}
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
          </Snackbar.Root>`
    : toastCard(icon);

  const message = connection
    ? "{ title: 'Connection restored', description: 'Changes can sync again.' }"
    : "{ title: intent[0].toUpperCase() + intent.slice(1) + ' notification', description: 'Your changes are ready.' }";
  const data = snackbar ? message : "{ title: 'Changes saved' }";
  const label = snackbar ? (connection ? 'Show snackbar' : 'Show {intent} snackbar') : 'Show toast';
  const placement = snackbar ? 'bottom-start' : (example ?? 'bottom-end');
  const setup = snackbar && !connection ? `  const intent = ${JSON.stringify(intent)};\n` : '';
  const undo = snackbar && !connection;
  const graphic = snackbar || icon;
  const iconImport = graphic
    ? `import { ${snackbar ? 'CloseIcon, ' : ''}PlusIcon } from '@sambl/icons';\n`
    : '';
  return `import { useMemo${undo ? ', useState' : ''} } from 'react';
${iconImport}import { Button, createToaster, NotificationProvider, ${graphic ? 'RichIcon, ' : ''}${snackbar ? 'FlexButton, Snackbar' : 'Toast'} } from '@sambl/ui';

function Example() {
${setup}${undo ? '  const [saved, setSaved] = useState(false);\n' : ''}  const toaster = useMemo(() => createToaster({ placement: '${placement}' }), []);
  return (
    <>
      <Button.Root
        type="button"
        size="500"
        variant="${snackbar ? 'secondary' : 'primary'}"
        intent="${snackbar ? 'neutral' : 'brand'}"
        onClick={() => ${undo ? `{ setSaved(true); toaster.create(${data}); }` : `toaster.create(${data})`}}
      >
        <Button.Label>${label}</Button.Label>
      </Button.Root>
      ${undo ? "<output>{saved ? 'Changes saved' : 'Draft'}</output>" : ''}
      <NotificationProvider toaster={toaster}>
        {(item) => (
${card}
        )}
      </NotificationProvider>
    </>
  );
}

<Example />;`;
}

function toastCard(icon: boolean) {
  const artwork = icon
    ? `
            <Toast.Icon>
              <RichIcon.Root size="400" aria-hidden="true">
                <RichIcon.MaskedContent>
                  <RichIcon.Graphic>
                    <PlusIcon />
                  </RichIcon.Graphic>
                </RichIcon.MaskedContent>
              </RichIcon.Root>
            </Toast.Icon>`
    : '';
  return `          <Toast.Root>${artwork}
            <Toast.Label>{item.title}</Toast.Label>
          </Toast.Root>`;
}
