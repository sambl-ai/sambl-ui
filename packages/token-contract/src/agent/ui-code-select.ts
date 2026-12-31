import { controlledChoice } from './ui-code-choices';
import { indent } from './ui-code-compositions';

const groupedTeams = `const groups = [
  {
    label: 'Product development',
    teams: [
      { label: 'Design', value: 'design' },
      { label: 'Engineering', value: 'engineering' },
    ],
  },
  {
    label: 'Business',
    teams: [
      { label: 'Marketing', value: 'marketing' },
      { label: 'Sales', value: 'sales' },
    ],
  },
];
const collection = createListCollection({ items: groups.flatMap((group) => group.teams) });`;

const detailedTeams = `const collection = createListCollection({
  items: [
    { label: 'Design', value: 'design', members: 8, color: 'colors.background.curacao-low' },
    { label: 'Engineering', value: 'engineering', members: 15, color: 'colors.background.absinthe-low' },
    { label: 'Marketing', value: 'marketing', members: 5, color: 'colors.background.prosecco-low' },
  ],
});`;

const teams = (loading: boolean) => `const collection = createListCollection({
  items: [
    { label: 'Design', value: 'design' },
    { label: 'Engineering', value: 'engineering'${loading ? ', disabled: true' : ''} },
    { label: 'Marketing', value: 'marketing' },
  ],
});`;

function teamOptions(custom: boolean, grouped: boolean, loading: boolean) {
  const row = custom
    ? `<Select.CustomItem key={item.value} item={item} gap="12px">
  <Flex boxSize={36} borderRadius="50%" alignItems="center" justifyContent="center" backgroundColor={item.color} aria-hidden="true">
    <Typography preset="compact.300.accent">{item.label[0]}</Typography>
  </Flex>
  <VStack gap="4px" flex="1" alignItems="start">
    <Select.CustomItemText preset="text.300.accent">{item.label}</Select.CustomItemText>
    <Typography aria-hidden="true" preset="compact.200.default" color="colors.content.neutral-secondary">
      {item.members} members
    </Typography>
  </VStack>
  <Select.CustomItemIndicator aria-hidden="true"><CheckIcon size={16} /></Select.CustomItemIndicator>
</Select.CustomItem>`
    : `<Select.Item key={item.value} item={item}${loading ? ' loading={item.disabled}' : ''}>
  <Select.ItemText>{item.label}</Select.ItemText>${
    loading
      ? `
  {item.disabled && (
    <Loader.Root boxSize={16} aria-hidden="true">
      <Loader.Track><Loader.Indicator /></Loader.Track>
    </Loader.Root>
  )}`
      : ''
  }
  <Select.ItemIndicator aria-hidden="true"><CheckIcon size={16} /></Select.ItemIndicator>
</Select.Item>`;
  if (!grouped)
    return `{collection.items.map((item) => (
${indent(row, 2)}
))}`;
  return `{groups.map((group) => (
  <Select.ItemGroup key={group.label}>
    <Select.ItemGroupLabel>{group.label}</Select.ItemGroupLabel>
    {group.teams.map((item) => (
${indent(row, 6)}
    ))}
  </Select.ItemGroup>
))}`;
}

export function selectExample(attrs: string, example?: string, parts: readonly string[] = []) {
  const custom = example === 'custom' || parts.includes('CustomItem');
  const grouped = example === 'grouped' || parts.includes('ItemGroup');
  const controlled = example === 'controlled';
  const loading = example === 'item-loading';
  const header = `import { CheckIcon, ChevronDownIcon } from '@sambl/icons';
import { Button, Select, createListCollection${custom ? ', Flex, Typography, VStack' : loading ? ', Loader' : ''} } from '@sambl/ui';

${grouped ? groupedTeams : custom ? detailedTeams : teams(loading)}`;
  const jsx = `<Select.Root${attrs}${
    controlled
      ? `
  open={open}
  onOpenChange={({ open }) => setOpen(open)}
  value={team ? [team] : []}
  onValueChange={({ value }) => setTeam(value[0] ?? '')}`
      : ''
  }
  collection={collection}
  name="team"
  positioning={{ sameWidth: true }}
  display="grid"
  gap="8px"
>
  <Select.Label>Choose a team</Select.Label>
  <Select.Control>
    <Select.Trigger asChild>
      <Button.Root type="button" variant="secondary" intent="neutral" width="100%" display="grid" gridTemplateColumns="minmax(0, 1fr)">
        <Button.Label><Select.ValueText placeholder="Select a team" /></Button.Label>
        <Select.Indicator display="inline-flex" marginInlineStart="auto" aria-hidden="true">
          <ChevronDownIcon size={16} />
        </Select.Indicator>
      </Button.Root>
    </Select.Trigger>
  </Select.Control>
  <Select.HiddenSelect />
  <Select.Portal>
    <Select.Positioner>
      <Select.Content width="100%" maxHeight="var(--available-height)" overflowY="auto">
${indent(teamOptions(custom, grouped, loading), 8)}
      </Select.Content>
    </Select.Positioner>
  </Select.Portal>
</Select.Root>`;
  return controlled
    ? controlledChoice(
        header,
        "const [open, setOpen] = useState(false);\nconst [team, setTeam] = useState('');",
        jsx,
        "{team ? 'Selected team · ' + collection.stringify(team) : 'No team selected'}",
      )
    : `${header}\n\n${jsx};`;
}
