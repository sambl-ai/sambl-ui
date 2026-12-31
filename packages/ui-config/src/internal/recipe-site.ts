import type { UiRecipeSite, UiRuntimeConfig } from '../types';
import { directRecipeKey } from './resolve-recipes';

export type RecipeUse = Pick<UiRecipeSite, 'props' | 'responsive'>;
type RecipeSite = UiRecipeSite;

/** Parts which create a different recipe from their component's primary Root. */
const parts: Record<string, Record<string, string>> = {
  Accordion: { Root: 'accordion', IndicatorButton: 'accordion-button' },
  Breadcrumbs: { Root: 'breadcrumbs', Item: 'breadcrumb' },
  Cell: { Root: 'shared-cell', Addon: 'shared-cell-addon' },
  Chips: { Root: 'chips', Item: 'chip' },
  Dropdown: { Root: 'dropdown', Item: 'select-item', Separator: 'separator' },
  Field: { Root: 'shared-field-shell' },
  List: { Root: 'shared-list', Item: 'list-item' },
  Progress: { Root: 'progress-bar' },
  SegmentedControl: { Root: 'segmented-control', Item: 'segment' },
  Select: {
    Root: 'select-item',
    Content: 'dropdown',
    Item: 'select-item',
    CustomItem: 'select-custom-item',
  },
  TabBar: { Root: 'tab-bar', Group: 'tab-bar-group', Item: 'tab-bar-item' },
  Tabs: { Root: 'tab' },
  Tooltip: { Root: 'tooltip', Panel: 'tooltip-content' },
};

const markdownTags: Record<string, string> = {
  Heading1: 'h1',
  Heading2: 'h2',
  Heading3: 'h3',
  Heading4: 'h4',
  Heading5: 'h5',
  Paragraph: 'paragraph',
  Image: 'image',
};

// A known root can omit secondary parts. A composition or another direct use
// can still claim those recipes, and wildcard imports retain the complete family.
export function optionalRecipeKeys(sites: readonly RecipeSite[]) {
  const candidates = new Set<string>();
  for (const { component, part } of sites) {
    if (part !== 'Root' || !Object.hasOwn(parts, component)) continue;
    const family = parts[component];
    for (const key of Object.values(family)) if (key !== family.Root) candidates.add(key);
  }
  return candidates;
}

/** Resolve a public JSX site to the recipe it directly evaluates. */
export function siteRecipe(
  config: UiRuntimeConfig,
  component: string,
  part: string,
): string | undefined {
  if (part === '*') return;
  const key =
    parts[component]?.[part] ??
    (component === 'Markdown' && Object.hasOwn(markdownTags, part) ? 'markdown' : undefined) ??
    (part === 'Root' || part === '' ? directRecipeKey(config, component) : undefined);
  return key && Object.hasOwn(config.recipeDefinitions, key) ? key : undefined;
}

function preferDefault(use: RecipeUse, axis: string, fallback: string): RecipeUse {
  const current = use.props[axis];
  if (current === null) return use;
  if (!current) return { ...use, props: { ...use.props, [axis]: [fallback] } };
  return {
    ...use,
    props: {
      ...use.props,
      [axis]: [...new Set(current.map((value) => value ?? fallback))],
    },
  };
}

function inheritAxis(
  use: RecipeUse,
  axis: string,
  parents: readonly RecipeUse[],
  includeDefault: boolean,
): RecipeUse {
  const own = use.props[axis];
  if (own === null || (own && !own.includes(null))) return use;
  if (!parents.length && !includeDefault)
    return { ...use, props: { ...use.props, [axis]: null }, responsive: true };
  const inherited = parents.map((parent) =>
    Object.hasOwn(parent.props, axis) ? parent.props[axis] : [null],
  );
  const values = [
    ...(own ?? []),
    ...(includeDefault ? [null] : []),
    ...inherited.flatMap((value) => value ?? []),
  ];
  return {
    ...use,
    props: {
      ...use.props,
      [axis]: inherited.some((value) => value === null) ? null : [...new Set(values)],
    },
    responsive: use.responsive || parents.some((parent) => parent.responsive),
  };
}
function siteUse(site: RecipeSite): RecipeUse {
  let use: RecipeUse = { props: site.props, responsive: site.responsive };
  if (site.component === 'Markdown' && Object.hasOwn(markdownTags, site.part))
    use = preferDefault(use, 'tag', markdownTags[site.part]);
  if (site.component === 'Image' && site.part === 'Root')
    use = preferDefault(use, 'aspectRatio', '1:1');
  if (site.component === 'Shape' && site.part === 'Root')
    use = preferDefault(use, 'shape', 'squircle');
  if (site.component === 'SegmentedControl' && site.part === 'Root')
    use = preferDefault(use, 'orientation', 'horizontal');
  return use;
}

function parentUses(sites: readonly RecipeSite[], component: string, parts: readonly string[]) {
  return sites
    .filter(
      (site) => site.component === component && (parts.includes(site.part) || site.part === '*'),
    )
    .map((site) =>
      site.part === '*' ? { props: { size: null, intent: null }, responsive: true } : siteUse(site),
    );
}

function chipIntentParents(config: UiRuntimeConfig, parents: readonly RecipeUse[]): RecipeUse[] {
  const group = config.recipeDefinitions.chips?.variantMap.intent ?? [];
  const item = config.recipeDefinitions.chip?.variantMap.intent ?? [];
  const fallback = group.find((value) => value === 'brand' || value === 'neutral');
  return parents.map((parent) => {
    const source = parent.props.intent;
    const selected = source?.map((value) => value ?? fallback) ?? [fallback];
    return {
      ...parent,
      props: {
        ...parent.props,
        intent:
          source === null
            ? null
            : [...new Set(selected.map((value) => (value && item.includes(value) ? value : null)))],
      },
    };
  });
}

export function inheritedSiteUse(
  config: UiRuntimeConfig,
  site: RecipeSite,
  sites: readonly RecipeSite[],
): RecipeUse {
  let use = siteUse(site);
  if (['Input', 'Textarea', 'InlineInput'].includes(site.component) && site.part === 'Root') {
    const fields = parentUses(sites, 'Field', ['Root', 'Control']);
    const inputs = parentUses(sites, 'Input', ['Root']);
    const candidates = [...fields, ...inputs];
    use = inheritAxis(use, 'size', candidates, true);
  }
  if (site.component === 'Chips' && site.part === 'Item') {
    const parents = parentUses(sites, 'Chips', ['Root']);
    use = inheritAxis(use, 'size', parents, false);
    use = inheritAxis(use, 'intent', chipIntentParents(config, parents), false);
  }
  if (site.component === 'SegmentedControl' && site.part === 'Item') {
    const parents = parentUses(sites, 'SegmentedControl', ['Root']);
    use = inheritAxis(use, 'size', parents, false);
  }
  return use;
}
