import { ChevronRightIcon, NavChevronLeftIcon, PlusIcon } from '@sambl/icons';
import { Breadcrumbs, Button, Cell, List, NavBar, RichIcon, SemanticText, TabBar } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Components/Compositions',
  parameters: {
    docs: {
      description: {
        component:
          'Структурные семейства собираются из публичных частей. Ссылки остаются нативными, а вложенные Cell и List.Item можно комбинировать.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const NavigationAndLists: Story = {
  render: () => (
    <div className="story-stack">
      <NavBar.Root aria-label="Main navigation">
        <NavBar.Start>
          <Button.Root size="300" variant="secondary" intent="neutral" aria-label="Back">
            <Button.Icon>
              <NavChevronLeftIcon size={16} aria-hidden="true" />
            </Button.Icon>
          </Button.Root>
        </NavBar.Start>
        <NavBar.Center>
          <SemanticText variant="header-xs">UI Kit</SemanticText>
        </NavBar.Center>
        <NavBar.End>
          <Button.Root size="300" variant="secondary" intent="neutral" aria-label="Add">
            <Button.Icon>
              <PlusIcon size={16} aria-hidden="true" />
            </Button.Icon>
          </Button.Root>
        </NavBar.End>
      </NavBar.Root>
      <Breadcrumbs.Root aria-label="Breadcrumb">
        <Breadcrumbs.List>
          <Breadcrumbs.Item>
            <Breadcrumbs.Link href="#home">Home</Breadcrumbs.Link>
            <Breadcrumbs.ItemSeparator aria-hidden="true">
              <RichIcon.Root size="100" shape="squircle">
                <RichIcon.MaskedContent>
                  <RichIcon.Graphic>
                    <ChevronRightIcon size={12} aria-hidden="true" />
                  </RichIcon.Graphic>
                </RichIcon.MaskedContent>
              </RichIcon.Root>
            </Breadcrumbs.ItemSeparator>
          </Breadcrumbs.Item>
          <Breadcrumbs.Item>
            <Breadcrumbs.Current aria-current="page">Components</Breadcrumbs.Current>
          </Breadcrumbs.Item>
        </Breadcrumbs.List>
      </Breadcrumbs.Root>
      <List.Root size="600" aria-label="Examples">
        <List.Item size="600">
          <List.Item.TitleContent>
            <List.Item.Title>First item</List.Item.Title>
          </List.Item.TitleContent>
        </List.Item>
        <List.Item size="600">
          <Cell.Root size="lg">
            <Cell.Content>Second item with cell layout</Cell.Content>
          </Cell.Root>
        </List.Item>
      </List.Root>
      <TabBar.Root aria-label="Bottom navigation">
        <TabBar.Groups>
          <TabBar.Group>
            <TabBar.Items>
              <TabBar.Item href="#home">
                <TabBar.ItemContent>Home</TabBar.ItemContent>
              </TabBar.Item>
              <TabBar.Item href="#settings">
                <TabBar.ItemContent>Settings</TabBar.ItemContent>
              </TabBar.Item>
            </TabBar.Items>
          </TabBar.Group>
        </TabBar.Groups>
      </TabBar.Root>
    </div>
  ),
};
