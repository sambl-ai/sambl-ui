// Attribute names are ASCII case insensitive in HTML. Keep the standard DOM API
// for simple names and give every other contract key its own reversible namespace.
const encodedPrefix = 'sambl-key-';

export const modeAttributeName = (collection: string): string => {
  if (/^[a-z0-9_-]+$/u.test(collection) && !collection.startsWith(encodedPrefix))
    return `data-${collection}`;
  const bytes = new TextEncoder().encode(collection);
  return (
    'data-' +
    encodedPrefix +
    Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  );
};

// The DOM value is always the original mode. Escape only the CSS representation,
// including '&' and commas that selector composition could otherwise interpret.
export const modeScope = (collection: string, mode: string): string => {
  const value = mode.replace(
    /[^a-zA-Z0-9_-]/gu,
    (char) => `\\${char.codePointAt(0)?.toString(16).padStart(6, '0')}`,
  );
  return `:where([${modeAttributeName(collection)}="${value}"])`;
};
