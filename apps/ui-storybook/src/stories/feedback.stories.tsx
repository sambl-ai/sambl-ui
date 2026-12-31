import { CloseIcon, PlusIcon } from '@sambl/icons';
import { Button, Modal, Popup, Progress, RichIcon, Slider, Tooltip } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

const meta = { title: 'Components/Feedback' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const RangeAndProgress: Story = {
  render: () => {
    const [value, setValue] = useState([40]);
    return (
      <div className="story-stack">
        <Slider.Root
          min={0}
          max={100}
          value={value}
          onValueChange={(details) => setValue(details.value)}
        >
          <Slider.Label>Completion</Slider.Label>
          <Slider.ValueText />
          <Slider.Control>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb index={0}>
              <Slider.HiddenInput />
            </Slider.Thumb>
          </Slider.Control>
        </Slider.Root>
        <Progress.Root value={value[0]} max={100}>
          <Progress.Label>Upload progress</Progress.Label>
          <Progress.ValueText />
          <Progress.Track>
            <Progress.Range />
          </Progress.Track>
        </Progress.Root>
      </div>
    );
  },
};

export const BottomSheet: Story = {
  render: () => (
    <Modal.Root>
      <Modal.Trigger asChild>
        <Button.Root size="500" variant="primary" intent="brand">
          <Button.Label>Open bottom sheet</Button.Label>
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
                  aria-label="Close sheet"
                >
                  <Button.Icon>
                    <CloseIcon />
                  </Button.Icon>
                </Button.Root>
              </Modal.CloseTrigger>
            </Modal.Header>
            <Modal.Body>
              <Modal.Description>This sheet keeps focus inside until it closes.</Modal.Description>
            </Modal.Body>
            <Modal.Footer>
              <Modal.CloseTrigger asChild>
                <Button.Root size="700" variant="secondary" intent="neutral">
                  <Button.Label>Cancel</Button.Label>
                </Button.Root>
              </Modal.CloseTrigger>
              <Modal.CloseTrigger asChild>
                <Button.Root size="700" variant="primary" intent="brand">
                  <Button.Label>Confirm</Button.Label>
                </Button.Root>
              </Modal.CloseTrigger>
            </Modal.Footer>
          </Modal.Content>
        </Modal.Positioner>
      </Modal.Portal>
    </Modal.Root>
  ),
};

export const PopupAndTooltip: Story = {
  render: () => (
    <div className="story-row">
      <Popup.Root>
        <Popup.Trigger asChild>
          <Button.Root size="500" variant="secondary" intent="neutral">
            <Button.Label>Open dialog</Button.Label>
          </Button.Root>
        </Popup.Trigger>
        <Popup.Portal>
          <Popup.Backdrop />
          <Popup.Positioner>
            <Popup.Content>
              <Popup.Header>
                <Popup.Title>Dialog title</Popup.Title>
              </Popup.Header>
              <Popup.Body>
                <Popup.Description>Press Escape to close.</Popup.Description>
              </Popup.Body>
              <Popup.Footer>
                <Popup.CloseTrigger asChild>
                  <Button.Root size="500" variant="tertiary" intent="neutral">
                    <Button.Label>Close</Button.Label>
                  </Button.Root>
                </Popup.CloseTrigger>
              </Popup.Footer>
            </Popup.Content>
          </Popup.Positioner>
        </Popup.Portal>
      </Popup.Root>
      <Tooltip.Root openDelay={100}>
        <Tooltip.Trigger asChild>
          <Button.Root size="500" variant="secondary" intent="neutral">
            <Button.Label>Hover or focus</Button.Label>
          </Button.Root>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Content>
              <Tooltip.Panel>
                <Tooltip.Text>
                  <RichIcon.Root size="100" aria-hidden="true">
                    <RichIcon.Graphic>
                      <PlusIcon />
                    </RichIcon.Graphic>
                  </RichIcon.Root>
                  Helpful context
                </Tooltip.Text>
                <Tooltip.Compensation />
              </Tooltip.Panel>
            </Tooltip.Content>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    </div>
  ),
};
