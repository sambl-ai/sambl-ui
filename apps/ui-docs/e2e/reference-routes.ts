import { readFileSync } from 'node:fs';

const reference = JSON.parse(
  readFileSync(new URL('../public/reference.json', import.meta.url), 'utf8'),
) as {
  components: Array<{ name: string; category: { name: string } }>;
};

const paths = new Map(
  reference.components.map((component) => [
    component.name,
    `/${component.category.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}/${component.name}`,
  ]),
);

export function componentRoute(name: string): string {
  const path = paths.get(name);
  if (!path) throw new Error(`Missing public component route: ${name}`);
  return path;
}
