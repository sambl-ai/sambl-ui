import { Checkbox, Radio, Switch, Typography } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

const meta = { title: 'Components/Selection' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Controlled: Story = {
  render: () => {
    const [checked, setChecked] = useState(false);
    const [enabled, setEnabled] = useState(false);
    const [choice, setChoice] = useState('email');
    return (
      <div className="story-stack">
        <Checkbox.Root
          display="inline-flex"
          gap="12px"
          alignItems="center"
          size="600"
          name="terms"
          checked={checked}
          onCheckedChange={(details) => setChecked(details.checked === true)}
        >
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Typography preset="text.300.default">Accept terms</Typography>
        </Checkbox.Root>
        <Switch.Root
          size="600"
          name="alerts"
          checked={enabled}
          onCheckedChange={(details) => setEnabled(details.checked)}
        >
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Switch.Label>Notifications</Switch.Label>
          <Switch.HiddenInput />
        </Switch.Root>
        <Radio.Root
          aria-label="Preferred channel"
          size="600"
          value={choice}
          onValueChange={(details) => setChoice(details.value ?? 'email')}
          name="channel"
        >
          <Typography preset="text.300.default">Preferred channel</Typography>
          <Radio.Item display="flex" gap="12px" alignItems="center" value="email">
            <Radio.ItemControl>
              <Radio.Indicator />
            </Radio.ItemControl>
            <Typography preset="text.300.default">Email</Typography>
          </Radio.Item>
          <Radio.Item display="flex" gap="12px" alignItems="center" value="push">
            <Radio.ItemControl>
              <Radio.Indicator />
            </Radio.ItemControl>
            <Typography preset="text.300.default">Push</Typography>
          </Radio.Item>
        </Radio.Root>
        <output>
          Terms: {checked ? 'yes' : 'no'} · Notifications: {enabled ? 'on' : 'off'} · Channel:{' '}
          {choice}
        </output>
      </div>
    );
  },
};
