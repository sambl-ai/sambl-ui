// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import {
  renderWithDesign,
  TestDesignProvider,
} from '../../../system/__tests__/test-design-provider';
import { Dropdown } from '../dropdown';

afterEach(cleanup);

it('connects a slotted trigger to an action menu and emits selection', async () => {
  const ref = createRef<HTMLButtonElement>();
  const onSelect = vi.fn();
  renderWithDesign(
    <Dropdown.Root onSelect={onSelect} defaultOpen>
      <Dropdown.Trigger asChild ref={ref}>
        <button type="button">Actions</button>
      </Dropdown.Trigger>
      <Dropdown.Content>
        <Dropdown.Items>
          <Dropdown.Item value="rename">
            <Dropdown.ItemText>Rename</Dropdown.ItemText>
          </Dropdown.Item>
          <Dropdown.Item value="delete" disabled>
            <Dropdown.ItemText>Delete</Dropdown.ItemText>
          </Dropdown.Item>
        </Dropdown.Items>
      </Dropdown.Content>
    </Dropdown.Root>,
  );
  const trigger = screen.getByRole('button', { name: 'Actions' });
  expect(ref.current).toBe(trigger);
  expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
  expect(screen.getByRole('menu', { name: 'Actions' }).className).toContain('dropdown__root');
  expect(screen.getByRole('menuitem', { name: 'Delete' }).getAttribute('aria-disabled')).toBe(
    'true',
  );
  const rename = screen.getByRole('menuitem', { name: 'Rename' });
  fireEvent.pointerDown(rename);
  await waitFor(() => expect(rename.hasAttribute('data-highlighted')).toBe(true));
  fireEvent.click(rename);
  await waitFor(() => expect(onSelect).toHaveBeenCalledWith({ value: 'rename' }));
  await waitFor(() => expect(trigger.getAttribute('aria-expanded')).toBe('false'));
});

it('keeps Ark group and separator semantics with Sambl styling', () => {
  renderWithDesign(
    <Dropdown.Root defaultOpen>
      <Dropdown.Trigger>Actions</Dropdown.Trigger>
      <Dropdown.Content>
        <Dropdown.Items>
          <Dropdown.ItemGroup>
            <Dropdown.ItemGroupLabel>Project</Dropdown.ItemGroupLabel>
            <Dropdown.Item value="rename">
              <Dropdown.ItemText>Rename</Dropdown.ItemText>
            </Dropdown.Item>
          </Dropdown.ItemGroup>
          <Dropdown.Separator />
          <Dropdown.Item value="archive">
            <Dropdown.ItemText>Archive</Dropdown.ItemText>
          </Dropdown.Item>
        </Dropdown.Items>
      </Dropdown.Content>
    </Dropdown.Root>,
  );
  const group = screen.getByRole('group', { name: 'Project' });
  expect(group.contains(screen.getByRole('menuitem', { name: 'Rename' }))).toBe(true);
  expect(screen.getByText('Project').className).toContain('dropdown__group-label');
  const divider = screen.getByRole('separator');
  expect(divider.tagName).toBe('HR');
  expect(divider.className).toContain('separator__root');
  expect(divider.getAttribute('data-part')).toBe('separator');
});

it('preserves a custom Separator child and style props as one Ark separator', () => {
  const example = (
    <Dropdown.Root defaultOpen>
      <Dropdown.Trigger>Actions</Dropdown.Trigger>
      <Dropdown.Content>
        <Dropdown.Separator asChild backgroundColor="colors.background.absinthe-high">
          <hr data-testid="custom-divider" aria-label="Section divider" />
        </Dropdown.Separator>
      </Dropdown.Content>
    </Dropdown.Root>
  );
  const serverHtml = renderToStaticMarkup(<TestDesignProvider>{example}</TestDesignProvider>);
  expect(serverHtml.match(/data-part="separator"/g)).toHaveLength(1);
  renderWithDesign(example);
  const divider = screen.getByRole('separator', { name: 'Section divider' });
  expect(divider.tagName).toBe('HR');
  expect(divider.className).toContain('separator__root');
  expect(divider.getAttribute('data-testid')).toBe('custom-divider');
  expect(screen.getAllByRole('separator')).toHaveLength(1);
});
