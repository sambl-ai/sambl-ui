import { Button, Dropdown } from '@sambl/ui';
import { useState } from 'react';

export function DropdownExample() {
  const [action, setAction] = useState('No action selected');
  return (
    <div>
      <Dropdown.Root onSelect={({ value }) => setAction(`Selected: ${value}`)}>
        <Dropdown.Trigger asChild>
          <Button.Root variant="secondary" intent="neutral">
            <Button.Label>Open actions</Button.Label>
          </Button.Root>
        </Dropdown.Trigger>
        <Dropdown.Portal>
          <Dropdown.Positioner>
            <Dropdown.Content>
              <Dropdown.Items>
                <Dropdown.Item value="rename">
                  <Dropdown.ItemText>Rename</Dropdown.ItemText>
                </Dropdown.Item>
                <Dropdown.Item value="duplicate">
                  <Dropdown.ItemText>Duplicate</Dropdown.ItemText>
                </Dropdown.Item>
                <Dropdown.Item value="delete" disabled>
                  <Dropdown.ItemText>Delete</Dropdown.ItemText>
                </Dropdown.Item>
              </Dropdown.Items>
            </Dropdown.Content>
          </Dropdown.Positioner>
        </Dropdown.Portal>
      </Dropdown.Root>
      <output>{action}</output>
    </div>
  );
}
