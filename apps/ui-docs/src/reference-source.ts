import type { UiCodeReferenceSnapshot } from '@sambl/token-contract/ui-code';
import type { UiRuntimeConfig } from '@sambl/ui-config';
import docsUrl from './generated/docs.json?url';

export type Source = {
  reference: UiCodeReferenceSnapshot;
  config: UiRuntimeConfig;
  media: { name: string; size: number; label: string }[];
  defaults: Record<string, Record<string, string>>;
};

export async function readData<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}`);
  return response.json();
}
export async function readSource(): Promise<Source> {
  const [data, reference] = await Promise.all([
    readData<Omit<Source, 'reference'>>(docsUrl),
    readData<UiCodeReferenceSnapshot>('/reference.json'),
  ]);
  return { ...data, reference };
}
