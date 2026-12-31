import { CloseIcon, PlusIcon } from '@sambl/icons';
import { Button, Modal, NavBar, Popup, RichIcon, Tooltip } from '@sambl/ui';
import { useState } from 'react';

export function PopupExample() {
  return (
    <Popup.Root>
      <Popup.Trigger asChild>
        <Button.Root size="500" variant="secondary" intent="neutral" type="button">
          <Button.Label>Open popup</Button.Label>
        </Button.Root>
      </Popup.Trigger>
      <Popup.Portal>
        <Popup.Backdrop />
        <Popup.Positioner>
          <Popup.Content>
            <Popup.Header>
              <NavBar.Root>
                <NavBar.Center variant="prominent">
                  <Popup.Title>Dialog title</Popup.Title>
                </NavBar.Center>
                <NavBar.End>
                  <Popup.CloseTrigger asChild>
                    <Button.Root
                      size="300"
                      variant="secondary"
                      intent="neutral"
                      aria-label="Close popup"
                    >
                      <Button.Icon>
                        <CloseIcon size={16} aria-hidden="true" />
                      </Button.Icon>
                    </Button.Root>
                  </Popup.CloseTrigger>
                </NavBar.End>
              </NavBar.Root>
            </Popup.Header>
            <Popup.Body>
              <Popup.Description>Review the details before continuing.</Popup.Description>
            </Popup.Body>
            <Popup.Footer>
              <Popup.CloseTrigger asChild>
                <Button.Root size="500" variant="secondary" intent="neutral" type="button">
                  <Button.Label>Close popup</Button.Label>
                </Button.Root>
              </Popup.CloseTrigger>
            </Popup.Footer>
          </Popup.Content>
        </Popup.Positioner>
      </Popup.Portal>
    </Popup.Root>
  );
}

export function ModalExample() {
  return (
    <Modal.Root>
      <Modal.Trigger asChild>
        <Button.Root size="500" variant="secondary" intent="neutral" type="button">
          <Button.Label>Open modal</Button.Label>
        </Button.Root>
      </Modal.Trigger>
      <Modal.Portal>
        <Modal.Backdrop />
        <Modal.Positioner>
          <Modal.Content>
            <Modal.Header>
              <Modal.Title>Confirm action</Modal.Title>
              <Modal.CloseTrigger asChild>
                <Button.Root
                  size="300"
                  variant="secondary"
                  intent="neutral"
                  aria-label="Close modal"
                >
                  <Button.Icon>
                    <CloseIcon size={16} aria-hidden="true" />
                  </Button.Icon>
                </Button.Root>
              </Modal.CloseTrigger>
            </Modal.Header>
            <Modal.Body>
              <Modal.Description>This sheet keeps focus inside until it closes.</Modal.Description>
            </Modal.Body>
            <Modal.Footer>
              <Modal.CloseTrigger asChild>
                <Button.Root size="500" variant="secondary" intent="neutral" type="button">
                  <Button.Label>Cancel</Button.Label>
                </Button.Root>
              </Modal.CloseTrigger>
            </Modal.Footer>
          </Modal.Content>
        </Modal.Positioner>
      </Modal.Portal>
    </Modal.Root>
  );
}

function TooltipPanelExample({ variant }: { variant: 'Default' | 'Custom' }) {
  return (
    <Tooltip.Panel role="note">
      <Tooltip.Text>
        {variant === 'Default' ? (
          <>
            <RichIcon.Root size="100" aria-hidden="true">
              <RichIcon.Graphic>
                <PlusIcon />
              </RichIcon.Graphic>
            </RichIcon.Root>
            Helpful context
          </>
        ) : (
          'Custom tooltip content'
        )}
      </Tooltip.Text>
      <Tooltip.Compensation aria-hidden="true" />
    </Tooltip.Panel>
  );
}

export function TooltipExample({ variant = 'Default' }: { variant?: 'Default' | 'Custom' }) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip.Root
      open={open}
      onOpenChange={(details) => setOpen(details.open)}
      openDelay={0}
      closeOnClick={false}
      closeOnPointerDown={false}
    >
      <Tooltip.Trigger asChild>
        <Button.Root
          size="500"
          variant="secondary"
          intent="neutral"
          type="button"
          onClick={() => setOpen(true)}
        >
          <Button.Label>Show tooltip</Button.Label>
        </Button.Root>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner>
          <Tooltip.Content>
            <TooltipPanelExample variant={variant} />
          </Tooltip.Content>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
