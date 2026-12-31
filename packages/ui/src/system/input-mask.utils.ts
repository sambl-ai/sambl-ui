type MaskSymbol = '9' | 'A' | '*';

const numberPartTypes = new Set(['currency', 'unit', 'percentSign']);

export function parseLocalizedNumber(input: string, locale: string): number | null {
  const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
  const group = parts.find((part) => part.type === 'group')?.value;
  const decimal = parts.find((part) => part.type === 'decimal')?.value;
  const minus = new Intl.NumberFormat(locale)
    .formatToParts(-1)
    .find((part) => part.type === 'minusSign')?.value;
  const digits = new Intl.NumberFormat(locale, { useGrouping: false })
    .formatToParts(9876543210)
    .filter((part) => part.type === 'integer')
    .map((part) => part.value)
    .join('');
  const digitMap = new Map(Array.from(digits, (digit, index) => [digit, String(9 - index)]));
  const normalized = Array.from(input, (character) => {
    if (character === group) return '';
    if (character === decimal) return '.';
    if (character === minus) return '-';
    return digitMap.get(character) ?? character;
  })
    .join('')
    .replace(/[^\d.+-]/g, '');
  if (!normalized || normalized === '-' || normalized === '+' || normalized === '.') return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

export function formatIntlNumber(
  value: number,
  formatter: Intl.NumberFormat,
  symbolPlacement: 'inline' | 'start' | 'end' = 'inline',
): { text: string; symbol: string } {
  const parts = formatter.formatToParts(value);
  if (symbolPlacement === 'inline')
    return { text: parts.map((part) => part.value).join(''), symbol: '' };
  const symbol = parts
    .filter((part) => numberPartTypes.has(part.type))
    .map((part) => part.value)
    .join('')
    .trim();
  const text = parts
    .filter((part) => !numberPartTypes.has(part.type))
    .map((part) => part.value)
    .join('')
    .trim();
  return { text, symbol };
}

const accepts: Record<MaskSymbol, (character: string) => boolean> = {
  '9': (character) => /[0-9]/.test(character),
  A: (character) => /\p{L}/u.test(character),
  '*': (character) => /[0-9\p{L}]/u.test(character),
};

/** 9 = digit, A = Unicode letter, * = alphanumeric. Prefix a literal with \\ to escape it. */
export function formatMaskedValue(input: string, mask: string): string {
  const characters = Array.from(input);
  let output = '';
  let pendingLiterals = '';
  let inputIndex = 0;
  let escaped = false;

  for (const symbol of mask) {
    if (!escaped && symbol === '\\') {
      escaped = true;
      continue;
    }
    const acceptsSymbol = !escaped && symbol in accepts ? accepts[symbol as MaskSymbol] : undefined;
    escaped = false;
    if (!acceptsSymbol) {
      if (characters[inputIndex] === symbol) inputIndex += 1;
      pendingLiterals += symbol;
      continue;
    }
    while (inputIndex < characters.length && !acceptsSymbol(characters[inputIndex] ?? '')) {
      inputIndex += 1;
    }
    const character = characters[inputIndex];
    if (character === undefined) break;
    output += pendingLiterals + character;
    pendingLiterals = '';
    inputIndex += 1;
  }
  return output;
}

/** Builds the visual pattern only; this string must never become an editor value. */
export function formatMaskGuide(value: string, mask: string): string {
  const entered = Array.from(value);
  let index = 0;
  let escaped = false;
  let guide = '';
  for (const symbol of mask) {
    if (!escaped && symbol === '\\') {
      escaped = true;
      continue;
    }
    const acceptsSymbol = !escaped && symbol in accepts ? accepts[symbol as MaskSymbol] : undefined;
    escaped = false;
    if (!acceptsSymbol) {
      if (entered[index] === symbol) index += 1;
      guide += symbol;
      continue;
    }
    const character = entered[index];
    if (character !== undefined && acceptsSymbol(character)) {
      guide += character;
      index += 1;
    } else guide += symbol;
  }
  return guide.slice(value.length);
}
